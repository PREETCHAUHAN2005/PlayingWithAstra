import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SRGBColorSpace,
} from 'three';
import type { Object3D } from 'three';
import type { Paint, V } from './geometry.ts';
import { common, weather } from './materials.ts';
import { randomStream } from '../simulation/math.ts';

// Batch glow cards per moving assembly. They are expanded in view space so a
// lantern remains circular from the pier, map and orbit.
export class Lights {
  private xyz: number[] = [];
  private rgba: number[] = [];
  private corners: number[] = [];
  add(p: V, size: number, color: Paint = 0xffab4b, strength = 0.7) {
    const c = new Color(color).convertLinearToSRGB();
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ]) {
      this.xyz.push(...p);
      this.rgba.push(c.r, c.g, c.b, strength);
      this.corners.push(x, y, size);
    }
    return this;
  }
  finish(parent: Object3D, signal = false) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('shade', new Float32BufferAttribute(this.rgba, 4));
    g.setAttribute('corner', new Float32BufferAttribute(this.corners, 3));
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { ...weather, uIntensity: { value: 1 } },
      defines: signal ? { SIGNAL: 1 } : {},
      vertexShader:
        common +
        `
        uniform float uIntensity;
        attribute vec4 shade;
        attribute vec3 corner;
        varying vec4 vColor;
        varying vec2 vUv;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          vUv=corner.xy;
          vColor=shade;
          vColor.a*=uIntensity;
          #ifdef SIGNAL
            vColor.rgb=uSignal;
          #endif
          p.xy+=corner.xy*corner.z;
          p.z+=min(.32,corner.z*.22);
          vColor.a*=1.-uChart*.6;
          gl_Position=projectionMatrix*p;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying vec4 vColor;
        void main(){
          float l=length(vUv);
          float a=max(0.,1.-l);
          float glow=a*a*a*.42+exp(-l*12.)*.83+exp(-l*63.);
          gl_FragColor=vec4(vColor.rgb,glow*vColor.a);
        }
      `,
    });
    const mesh = new Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    parent.add(mesh);
    return mesh;
  }
}

type Style = {
  fg?: string;
  bg?: string;
  border?: string;
  small?: string;
  serif?: boolean;
  weight?: string;
};
export class Signs {
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  private xyz: number[] = [];
  private uv: number[] = [];
  private row = 0;
  private rand = randomStream(829);
  constructor() {
    this.canvas.width = 1024;
    this.canvas.height = 2048;
    this.ctx = this.canvas.getContext('2d')!;
  }
  add(p: V, width: number, height: number, text: string, angle = 0, style: Style = {}) {
    const { fg = '#ffebba', bg = '#133345', border, small, serif = false, weight = 'bold' } = style;
    const ctx = this.ctx;
    const w = 1008,
      h = Math.min(356, Math.round((w * height) / width)),
      y = this.row;
    if (y + h > 2048) throw Error('Sign atlas overflow');
    ctx.save();
    ctx.translate(8, y + 3);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (border) {
      ctx.lineWidth = 5;
      ctx.strokeStyle = border;
      ctx.strokeRect(15, 15, w - 30, h - 30);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fg;
    const face = serif ? 'Georgia,serif' : 'Arial,sans-serif';
    ctx.font = weight + ' ' + Math.round(h * (small ? 0.48 : 0.7)) + 'px ' + face;
    ctx.fillText(text, w / 2, h * (small ? 0.38 : 0.543), w * 0.873);
    if (small) {
      ctx.font = 'bold ' + Math.round(h * 0.18) + 'px Arial,sans-serif';
      ctx.fillText(small, w / 2, h * 0.77, w * 0.81);
    }
    ctx.fillStyle = '#321b0c28';
    for (let i = 0; i < 1300; i++)
      ctx.fillRect(w * this.rand(), h * this.rand(), 2 + 8 * this.rand(), this.rand() * 3);
    ctx.restore();
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 1],
      [0, 1],
      [0, 0],
    ]) {
      const dx = (s - 0.5) * width;
      this.xyz.push(p[0] + Math.cos(angle) * dx, p[1] + (t - 0.5) * height, p[2] - Math.sin(angle) * dx);
      this.uv.push((8 + w * s) / 1024, 1 - (y + 3 + h * (1 - t)) / 2048);
    }
    this.row += h + 6;
    return this;
  }
  finish(parent: Object3D) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    // Keep the original texels and anisotropy. A one-line nameplate used
    // to upload and mipmap a mostly empty 2048-row atlas.
    const cropped = document.createElement('canvas');
    cropped.width = this.canvas.width;
    cropped.height = this.row;
    cropped.getContext('2d')!.drawImage(this.canvas, 0, 0);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++)
      uv.setY(i, 1 - ((1 - uv.getY(i)) * this.canvas.height) / this.row);
    const tex = new CanvasTexture(cropped);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    const mesh = new Mesh(g, new MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.2 }));
    parent.add(mesh);
  }
}
