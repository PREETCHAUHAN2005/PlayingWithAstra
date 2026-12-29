import { BackSide, Group, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import type { Scene } from 'three';
import { randomStream, TAU } from '../simulation/math.ts';
import { LIGHTHOUSE } from '../simulation/harbour.ts';
import { Shapes } from './geometry.ts';
import type { V } from './geometry.ts';
import { common, distant, lit, weather } from './materials.ts';
import { Lights, Signs } from './details.ts';

function skyDome() {
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: weather,
    vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:
      common +
      `
      varying vec3 vDir;
      void main(){
        vec3 d=normalize(vDir);
        float h=max(.0,d.y);
        float amber=pow(max(0.,dot(d,normalize(vec3(.18,.064,-1.)))),8.);
        vec3 horizon=mix(vec3(.46,.63,.72),vec3(1.,.712,.54),amber);
        vec3 sky=mix(horizon,vec3(.226,.427,.645),smoothstep(.015,.29,h));
        sky=mix(sky,vec3(.036,.088,.185),smoothstep(.13,.81,h));
        vec2 uv=d.xz/(.21+h)*vec2(.305,.40);
        uv.x+=uTime*.0016;
        float a=texture2D(uNoise,uv).r;
        float b=texture2D(uNoise,uv*2.17+vec2(.7,uTime*.00086)).r;
        float c=texture2D(uNoise,uv*5.62).r;
        float clouds=a*.62+b*.25+c*.13;
        float coverage=smoothstep(.33,.64,clouds)*smoothstep(.045,.215,h);
        vec3 cloud=mix(vec3(.34,.42,.55),vec3(.075,.16,.279),smoothstep(.28,.79,clouds+.34*h));
        cloud+=vec3(1.,.46,.32)*amber*(1.-smoothstep(.11,.35,h))*.31;
        sky=mix(sky,cloud,.83*coverage);
        sky+=vec3(.89,.47,.23)*exp(-sq((h-.078)/.041))*amber*.21;
        float noise=fract(sin(dot(floor(gl_FragCoord.xy),vec2(8.173,17.73)))*4389.811);
        gl_FragColor=vec4(sky+(noise-.5)*.006,1.);
      }`,
  });
  const mesh = new Mesh(new SphereGeometry(240, 36, 20), m);
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  return mesh;
}

export function palm(
  q: Shapes,
  x: number,
  y: number,
  z: number,
  h: number,
  lean: number,
  rand: () => number,
  detail = false,
) {
  const point = (t: number): V => [x + lean * (2 * t - t * t), y + t * h, z + lean * t * 0.3];
  const trunks = detail ? 5 : 2;
  for (let j = 0; j < trunks; j++)
    q.rod(
      point(j / trunks),
      point((j + 1) / trunks),
      h * (0.025 - (j * 0.01) / trunks),
      j % 2 ? 0x593f30 : 0x765344,
      detail ? 6 : 4,
      h * (0.025 - ((j + 1) * 0.01) / trunks),
    );
  const crown = point(1);
  for (let j = 0; j < (detail ? 11 : 8); j++) {
    const a = j * 2.4 + rand() * 0.25,
      span = h * (0.22 + 0.23 * rand());
    const lift = 0.13 + rand() * 0.13,
      drop = 0.125 + 0.19 * rand();
    const color = [0x225147, 0x23463a, 0x357769, 0x426449][j % 4];
    const pos = (t: number, side: number): V => {
      const s = Math.sin(Math.PI * t);
      const w = h * 0.062 * s * side;
      return [
        crown[0] + Math.sin(a) * span * t + w * Math.cos(a),
        crown[1] + h * (lift * 1.9 * t - drop * 1.62 * t * t) - Math.abs(side) * h * 0.052 * s,
        crown[2] + Math.cos(a) * span * t - w * Math.sin(a),
      ];
    };
    const steps = detail ? 7 : 3;
    for (let k = 0; k < steps; k++) {
      const t = k / steps,
        u = (k + 1) / steps;
      if (!detail) q.quad(pos(t, -1), pos(u, -1), pos(u, 1), pos(t, 1), color, true);
      else
        for (const side of [-1, 1]) {
          q.quad(pos(t, 0), pos(u, 0), pos(u, side), pos(t + 0.018, side * 0.7), color, true);
        }
    }
  }
}

function hills(scene: Group) {
  const rand = randomStream(6074);
  const q = new Shapes(),
    glow = new Shapes();
  // The foothills are continuous land, including when the camera climbs
  // above them. Build the coast, terraced slopes and ridges as connected bands.
  const palette = [0x38505a, 0x173a43, 0x153345, 0x173449, 0x213750, 0x2a4460, 0x354761, 0x3b5269];
  const strips: V[][] = [];
  const count = 170;
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count,
      x = Math.sin(a),
      z = -Math.cos(a);
    const coast = 1 / Math.max(Math.abs(x) / 40, -z / 60, z / 31) + rand() * 2;
    const rise = (k: number) =>
      0.083 + 0.031 * Math.cos(a * 7 + k * 2) + 0.027 * Math.cos(a * 13 + k) + 0.016 * rand();
    strips.push([
      [x * (coast - 0.77), -0.45, z * (coast - 0.77)],
      [x * coast, 0.89 + rand() * 0.46, z * coast],
      [x * (coast + 4), 1.37 + rand() * 0.91, z * (coast + 4)],
      [x * (coast + 13), 2.4 + rise(2) * 24, z * (coast + 13)],
      [x * 88, 2 + rise(1) * 68, z * 88],
      [x * 109, 1.4 + rise(2) * 45, z * 109],
      [x * 141, 2.64 + rise(0) * 151, z * 141],
      [x * 173, 4 + rand() * 6, z * 173],
      [x * 315, -4, z * 315],
    ]);
  }
  for (let i = 0; i < count; i++) {
    const a = strips[i],
      b = strips[(i + 1) % count];
    for (let k = 0; k < palette.length; k++) q.quad(a[k], a[k + 1], b[k + 1], b[k], palette[k], true);
  }
  for (let i = 0; i < 170; i++) {
    const x = -62 + rand() * 124,
      z = -66 + rand() * 3 + Math.sin(x * 0.089) * 1.48;
    const h = 2.7 + rand() ** 2 * 4.2,
      w = 1 + rand() * 2.2;
    if (Math.abs(x) < 7 && rand() < 0.87) continue;
    q.box([x, h * 0.5, z], [w, h, 2], rand() < 0.4 ? 0x3f5664 : 0x244051);
    q.box([x, h + 0.08, z], [w + 0.3, 0.22, 2.3], 0x172c38);
    if (rand() < 0.78)
      glow.box(
        [x - 0.2, h - 0.53, z + 1.02],
        [0.12 + rand() * 0.3, 0.18, 0.04],
        rand() < 0.25 ? 0xf7d1ab : 0xffac60,
      );
    if (i % 4 === 0) palm(q, x, 1.62, z + 2, 2.5 + rand() * 5, rand() * 2 - 1, rand);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const x = (48 + rand() * 8) * side,
        z = -54 + i * 2.74;
      const h = 1.2 + rand() * 6.3;
      q.box([x, h * 0.43, z], [9, h, 4], 0x274255);
      glow.box([x - 4.52 * side, h * 0.45, z], [0.15, 0.2, 0.4], 0xffb45e);
      if (i % 3 === 0) palm(q, x - side * 5, 1.4, z, h + rand() * 6, rand() - 1, rand);
    }
  }
  q.finish(scene, distant);
  glow.finish(scene, lit);
}

function lighthouse(scene: Scene) {
  const island = new Group();
  island.userData.landmark = 'Lighthouse';
  island.position.set(LIGHTHOUSE.x, 0, LIGHTHOUSE.z);
  scene.add(island);
  const q = new Shapes(),
    bulbs = new Shapes(),
    lights = new Lights(),
    signs = new Signs();
  const rand = randomStream(213);
  for (let i = 0; i < 65; i++) {
    const a = i * 2.4,
      r = 2.7 + rand() * 4;
    q.box(
      [Math.sin(a) * r, 0.38 + rand() * 0.37, Math.cos(a) * r * 0.68],
      [1.15 + rand() * 2.6, 0.9 + rand(), 1 + rand()],
      i % 3 ? 0x394455 : 0x655e5a,
      [rand() * 0.7, a, rand() * 0.64],
    );
  }
  const red = 0xd04732,
    white = 0xf7dfb2,
    iron = 0x223040;
  q.cylinder([0, 0.91, 0], 4.3, 1.82, 0x554f48, 22, 4.18);
  q.cylinder([0, 1.99, 0], 4.24, 0.34, 0x968377, 22);
  q.cylinder([0, 2.41, 0], 2.07, 0.56, 0x374353, 24);
  for (let i = 0; i < 5; i++) {
    q.cylinder(
      [0, 3.59 + i * 1.8, 0],
      1.76 - 0.131 * i,
      1.81,
      i % 2 ? red : white,
      28,
      1.76 - 0.131 * (i + 1),
    );
    if (i % 2 === 0) {
      q.box([0, 3.33 + i * 1.8, 1.77 - 0.131 * i], [0.39, 0.84, 0.12], iron);
      bulbs.box([0, 3.37 + i * 1.8, 1.85 - 0.131 * i], [0.24, 0.63, 0.04], 0xffb657);
    }
  }
  q.box([0, 3.24, 1.76], [0.93, 1.88, 0.15], 0x385460);
  q.box([0, 4.22, 1.79], [1.25, 0.19, 0.46], iron);
  signs.add([0, 4.72, 1.69], 0.92, 0.44, 'K-3', 0, { bg: '#132d3a' });
  q.cylinder([0, 11.81, 0], 1.21, 0.44, iron, 24, 1.69);
  q.cylinder([0, 12.12, 0], 1.82, 0.22, iron, 32);
  q.cylinder([0, 12.39, 0], 1.02, 0.38, red, 24);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    q.cylinder([1.61 * Math.cos(a), 12.66, 1.61 * Math.sin(a)], 0.032, 0.9, iron, 6);
    q.cylinder([0.96 * Math.cos(a), 13.37, 0.96 * Math.sin(a)], 0.054, 1.71, iron, 6);
  }
  for (const h of [12.53, 13.1]) q.ring([0, h, 0], 1.62, 0.036, iron, [Math.PI / 2, 0, 0], 32);
  q.cylinder([0, 14.29, 0], 1.37, 0.19, iron, 32);
  q.cylinder([0, 14.82, 0], 1.32, 0.91, red, 32, 0.24);
  q.rod([0, 15.2, 0], [0, 16.7, 0], 0.059, iron);
  bulbs.cylinder([0, 13.35, 0], 0.94, 1.6, 0xffeba0, 18);
  bulbs.oval([0, 16.71, 0], [0.11, 0.11, 0.11], 0xff3f1a);
  lights.add([0, 13.35, 1.1], 6.2, 0xff9732, 1.45).add([0, 13.35, 1.1], 1.9, 0xffffa7, 1);
  q.box([-2.58, 3.25, -0.81], [2.8, 2.21, 2.8], white);
  for (const s of [-1, 1])
    q.box([-2.58 + s * 0.78, 4.58, -0.81], [1.86, 0.18, 3.12], 0xa83e24, [0, 0, -s * 0.34]);
  bulbs.box([-2.66, 3.27, 0.63], [0.61, 0.75, 0.03], 0xffb457);
  lights.add([-2.66, 3.27, 0.74], 1.5);
  q.finish(island);
  bulbs.finish(island, lit);
  lights.finish(island);
  signs.finish(island);
}

export function horizon(scene: Scene) {
  scene.add(skyDome());
  const backdrop = new Group();
  scene.add(backdrop);
  hills(backdrop);
  lighthouse(scene);
  return backdrop;
}
