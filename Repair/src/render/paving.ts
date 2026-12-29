import { CanvasTexture, ShaderMaterial } from 'three';
import type { Object3D } from 'three';
import {
  lamps,
  market,
  moorings,
  obstacles,
  posts,
  pier,
  SIGNAL,
  SWITCH,
} from '../simulation/harbour.ts';
import { Shapes } from './geometry.ts';
import { common, weather } from './materials.ts';
import { reflected, reflection } from './water.ts';

// Red stores ambient occlusion, green stores warm pools of light, and blue
// stores the roof mask. The map is baked once in metres, not in screen space.
function lightMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1024, 768);
  ctx.scale(1024 / 48, 768 / 36);
  ctx.translate(24, 8);
  ctx.globalCompositeOperation = 'lighter';
  function halo(x: number, z: number, w: number, h: number, c: 'red' | 'lime', strength: number) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(w, h);
    const gradient = ctx.createRadialGradient(0, 0, 0.015, 0, 0, 1);
    gradient.addColorStop(0, c);
    gradient.addColorStop(0.34, c === 'red' ? '#ff00007f' : '#00ff009d');
    gradient.addColorStop(1, c === 'red' ? '#ff000000' : '#00ff0000');
    ctx.globalAlpha = strength;
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  const { left, right, front, back } = market;
  ctx.shadowBlur = 30;
  ctx.shadowColor = 'blue';
  ctx.fillStyle = '#0000ff';
  ctx.fillRect(left, front, right - left, back - front);
  ctx.shadowBlur = 0;
  for (const b of obstacles) {
    ctx.shadowBlur = 26;
    ctx.shadowColor = 'red';
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(b.left, b.front, b.right - b.left, b.back - b.front);
    ctx.shadowBlur = 0;
  }
  for (const p of [...posts, ...moorings, ...lamps, SWITCH, SIGNAL]) {
    halo(p.x, p.z, 0.88, 0.65, 'red', 0.95);
    halo(p.x - 0.16, p.z + 0.08, 1.45, 0.63, 'red', 0.61);
  }
  for (const p of lamps) halo(p.x, p.z, 3.9, 4.9, 'lime', 0.91);
  for (let x = -15; x < 0; x += 4.8) halo(x, 6.7, 3.4, 4.75, 'lime', 0.91);
  for (let x = -17; x < 22; x += 5.5) halo(x, 19, 3.38, 3.8, 'lime', 0.76);
  for (const x of [8.3, 12.66, 16]) halo(x, 7.2, 2.3, 4, 'lime', 0.84);
  halo(3.35, 1.28, 2.8, 3.76, 'lime', 0.97);
  halo(-2.51, 4.33, 3.2, 2.95, 'lime', 0.88);
  halo(1.63, 10.7, 2.5, 3.4, 'lime', 0.93);
  const tex = new CanvasTexture(canvas);
  tex.flipY = false;
  return tex;
}
function material() {
  return new ShaderMaterial({
    uniforms: { ...weather, ...reflection, uLights: { value: lightMap() } },
    vertexShader: `
      varying vec3 vP,vN;
      void main(){
        vP=position;
        vN=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:
      common +
      reflected +
      `
      varying vec3 vP,vN;
      uniform sampler2D uLights;
      uniform vec3 uWalker;
      void main(){
        vec3 p=vP;
        vec2 s=p.xz;
        vec3 eye=cameraPosition-p;
        float d=length(eye);
        bool pier=s.y<-.001;
        bool stepFace=s.y>2.399 && s.y<4.801;
        bool lane=s.y>10.4 && !pier;
        vec4 n=texture2D(uNoise,s*.097);
        vec2 stepOffset=s-uWalker.xz;
        float contact=1.-.64*uWalker.y*(1.-smoothstep(.01,.31,dot(stepOffset,stepOffset)));
        vec4 gr=texture2D(uNoise,s*.639+vec2(.7,.1));
        vec3 light=texture2D(uLights,(s+vec2(24.,8.))/vec2(48.,36.)).rgb;
        if(uDetail<.5 || uChart>.95){
          // The low-frequency pass keeps seam direction, lighting and the sweep.
          vec2 uv=s/(pier?vec2(2.48,.242):stepFace?vec2(1.24,.4):vec2(.83,.477));
          uv.x+=.5*mod(floor(uv.y),2.);
          vec2 gap=.5-abs(fract(uv)-.5);
          vec3 base=pier?vec3(.321,.219,.141):vec3(.149,.204,.245);
          base*=.65+.35*smoothstep(.0,.034,min(gap.x,gap.y));
          base+=.087*(n.r-.5)+.076*(gr.g-.5);
          float wet=smoothstep(.39,.632,n.r)*(1.-light.b);
          if(vN.y>.5&&uChart<.95)base=mix(base,mirrorAt(vec3(s.x,-p.y,s.y),(gr.rg-.5)*.041),.36*wet);
          vec3 glow=vec3(1.,.514,.18);
          base+=glow*(light.g*.174+beacon(p)*(.136+.25*wet));
          base+=uSignal*falloff(p-vec3(3.65,1.,-3.81),2.)*.39;
          gl_FragColor=vec4(haze(base*contact*(1.-.69*light.r-.21*light.b),p),1.);
          return;
        }
        vec2 tile=pier?vec2(2.48,.242):stepFace?vec2(1.24,.4):lane?vec2(.327,.222):vec2(.83,.477);
        vec2 grid=s/tile;
        if(!stepFace)grid.y+=(gr.r-.5)*.035+(n.r-.5)*.09;
        grid.x+=mod(floor(grid.y),2.)*.5+(gr.a-.5)*.024;
        vec2 edge=abs(fract(grid)-.5);
        vec2 gutter=(.5-edge)*tile;
        vec2 cell=floor(grid);
        float variation=texture2D(uNoise,(cell+.5)/256.).b;
        float gap=min(gutter.x,gutter.y);
        float bevel=smoothstep(.004,.016+(gr.g-.5)*.011,gap);
        float lip=(1.-smoothstep(.0,.027,gap))*bevel;
        float puddle=smoothstep(.386,.619,n.r*.87+gr.r*.13+gr.g*.153);
        vec3 material=pier?vec3(.293,.204,.138):lane?vec3(.245,.241,.244):vec3(.157,.201,.246);
        material+=vec3(.049,.076,.094)*(variation-.38);
        material+=.087*(gr.r-.5)+.12*(gr.g-.5)+.087*(gr.b-.5);
        if(pier)material+=vec3(.14,.089,.04)*(texture2D(uNoise,s*vec2(.083,1.6)).r-.5);
        float broken=gr.b*.25+gr.r*.75;
        if(stepFace && gutter.y<.027 && broken>.29)material+=vec3(.185,.159,.11);
        vec3 rgb=material*(.61+.39*bevel);
        float wet=(.22+.78*puddle)*(1.-light.b*.81);
        float grazing=1.-sat(eye.y/d);
        float reflectionAmount=(.13+.7*pow(grazing,1.34))*wet;
        float spec=(gr.g-.5)*.095+(gr.r-.5)*.047;
        float small=(gr.a-.5)*.026;
        if(vN.y>.5) {
          vec3 mirror=mirrorAt(vec3(s.x,-p.y,s.y),vec2(small,spec)*(.37+.7*puddle));
          rgb=mix(rgb,mirror,reflectionAmount*(1.-uChart)*.84);
          if(uDetail>.5&&d<18.)rgb+=vec3(.086,.126,.148)*ringlets(s*2.26)*wet;
          rgb+=lip*vec3(.084,.13,.16);
        }else{
          rgb*=.56;
          if(stepFace){
            float l=fract((p.y-.98)/.11);
            rgb+=vec3(.115,.126,.143)*smoothstep(.43,.99,l);
          }
        }
        float jitter=(gr.g+n.g-1.)*.65;
        float call=glint(s,vec2(3.35,1.28),.24,3.58,jitter);
        float glows=glint(s,vec2(-2.8,4.06),.46,3.86,jitter)+
          glint(s,vec2(1.59,10.58),.53,3.46,jitter)+glint(s,vec2(-6.4,1.1),.39,3.45,jitter)+
          glint(s,vec2(6.42,2.1),.43,3.52,jitter);
        float shine=pow(sat(.38+gr.r*.66+spec*3.),2.)*(1.-uChart);
        vec3 amber=vec3(1.,.51,.174);
        rgb+=light.g*(.58*material+.11)*amber;
        rgb+=amber*(glows+call)*wet*shine*(.68+.13*bevel);
        rgb+=uSignal*(falloff(p-vec3(3.65,1.,-3.81),1.9)*.37+
          glint(s,vec2(3.65,-3.81),.39,8.33,jitter)*shine*wet);
        rgb+=amber*beacon(p)*(.28*material+.074+.47*shine*wet);
        rgb*=1.-light.r*.75;
        rgb*=1.-light.b*.39;
        gl_FragColor=vec4(haze(rgb*contact,p),1.);
      }
    `,
  });
}

export function paving(parent: Object3D) {
  const q = new Shapes();
  q.box([0, 0.265, 1.21], [40, 1.43, 2.42], 0xffffff);
  for (let i = 0; i < 6; i++) {
    const y = 0.98 + 0.11 * (i + 1);
    q.box([0, (y - 0.46) / 2, 2.6 + 0.4 * i], [40, y + 0.46, 0.4], 0xffffff);
  }
  q.box([0, 0.59, 15.4], [40, 2.1, 21.2], 0xffffff);
  q.box(
    [(pier.left + pier.right) / 2, 0.84, pier.front / 2],
    [pier.right - pier.left, 0.28, -pier.front],
    0xffffff,
  );
  q.finish(parent, material());
}
