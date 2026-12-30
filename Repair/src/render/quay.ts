import { Group, MeshBasicMaterial } from 'three';
import type { Object3D } from 'three';
import { floor, lamps, moorings, SIGNAL, SWITCH } from '../simulation/harbour.ts';
import type { Frame } from '../simulation/world.ts';
import { TAU, randomStream } from '../simulation/math.ts';
import { Lights, Signs } from './details.ts';
import { Shapes } from './geometry.ts';
import type { V } from './geometry.ts';
import { lit, weather, wood } from './materials.ts';

const brass = 0xc28842,
  iron = 0x21303b,
  dark = 0x17232a,
  cream = 0xffe2b1,
  teak = 0x774836,
  rope = 0xc39660;
const flat: V = [Math.PI / 2, 0, 0];

function cable(q: Shapes, center: V, r: number, turns: number, thickness: number, horizontal = false) {
  const [x, y, z] = center;
  const points = Math.floor(turns * 24);
  let a: V = [x + r, y, z];
  for (let i = 1; i <= points; i++) {
    const angle = (i * TAU) / 24;
    const radius = horizontal ? r + (thickness * 1.78 * i) / 24 : r;
    const b: V = [
      x + radius * Math.cos(angle),
      y + (horizontal ? 0 : (i * thickness * 1.78) / 24) + 0.012 * Math.sin(angle * 2.4),
      z + radius * Math.sin(angle),
    ];
    q.rod(a, b, thickness, i % 3 ? rope : 0xab7b4d, 6);
    a = b;
  }
}

function dock(parent: Object3D) {
  const q = new Shapes(),
    coils = new Shapes(),
    metal = new Shapes();
  const rand = randomStream(994);
  for (let i = 0; i < 6; i++) {
    const x = 3.49 + 1.75 * i;
    for (const z of [-4.54, -2.47, -0.29]) {
      q.cylinder([x, 0.095, z], 0.194, 1.86, teak, 10);
      metal.cylinder([x, 0.49, z], 0.211, 0.125, iron);
    }
    if (i === 1 || i === 4) metal.ring([x, 0.495, -4.846], 0.33, 0.115, 0x111a24);
    q.box([x, 0.614, -2.42], [0.2, 0.22, 4.76], teak);
  }
  for (const z of [-4.698, -2.61]) q.box([7.9, 0.64, z], [9.45, 0.23, 0.15], 0x593832);
  for (const { x, z } of moorings) {
    const y = floor(z),
      near = z > 4;
    const r = near ? 0.235 : 0.165,
      h = near ? 1.37 : 1.1;
    q.cylinder([x, y + h * 0.41, z], r, h * 1.18, 0x734733, 14, r * 0.96);
    metal.cylinder([x, y + h * 0.124, z], r * 1.14, 0.096, iron, 16);
    metal.cylinder([x, y + h * 0.84, z], r * 1.067, 0.101, iron, 16);
    q.cylinder([x, y + h, z], r * 0.95, 0.028, 0xb38c63, 14);
    if (near) {
      cable(coils, [x, y + 0.613, z], r + 0.026, 4, 0.037);
      cable(coils, [x - 0.21, y + 0.061, z + 0.43], 0.21, 3.33, 0.038, true);
      q.wire([x, y + 0.66, z + 0.254], [x + 0.74, y + 0.084, z + 0.2], 0.14, 0.039, rope, 12);
      q.wire([x, y + 0.817, z - 0.24], [x + 3.39, y + 0.93, z - 0.26], 0.45, 0.052, rope);
    } else {
      for (let i = 0; i < 4; i++)
        q.cylinder([x, y + 0.51 + i * 0.054, z], r + 0.022, 0.05, i % 2 ? rope : 0x906846, 12);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      metal.oval(
        [x + Math.sin(a) * r * 1.072, y + 0.84 * h, z + Math.cos(a) * r * 1.072],
        [0.021, 0.021, 0.021],
        brass,
      );
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = i * 1.8 - 18.88;
    q.box([x, 0.64, -0.031], [1.78, 0.415, 0.09], 0x51616a);
    q.box([x, 0.178, -0.037], [1.78, 0.456, 0.096], 0x28434d);
    q.box([x, 0.94, 0.047], [1.794, 0.085, 0.18], 0x9aa19e);
    if (x < 3 || x > 13) q.box([x, 0.987, 0.144], [1.3 + rand() * 0.34, 0.009, 0.065], 0xd79933);
  }
  for (let i = 0; i < 9; i++) {
    const x = 3.7 + i;
    metal.box([x, 0.986, -4.71], [0.94, 0.014, 0.114], i % 2 ? 0xd68c26 : 0x262d31);
  }
  for (let i = 0; i < 5; i++) {
    for (const x of [3.4, 12.37]) metal.box([x, 0.984, -i - 0.45], [0.113, 0.014, 0.935], 0xd49745);
  }
  q.finish(parent, wood);
  coils.finish(parent, wood).layers.set(2);
  metal.finish(parent);
}

function callBox(parent: Object3D) {
  const g = new Group();
  g.userData.landmark = 'Call box';
  g.position.set(SWITCH.x, 0.98, SWITCH.z);
  g.rotation.y = -0.369;
  parent.add(g);
  const q = new Shapes(),
    steel = new Shapes(),
    labels = new Signs(),
    light = new Shapes(),
    glow = new Lights();
  q.box([0, 1.32, 0], [0.31, 2.66, 0.29], teak);
  q.box([0, 2.5, 0], [1.43, 0.49, 0.391], 0x323b3c);
  steel.box([0, 0.078, 0], [0.587, 0.156, 0.563], iron);
  steel.box([0, 0.278, 0], [0.417, 0.33, 0.405], 0x364953);
  for (const y of [0.42, 1.864, 2.667]) steel.box([0, y, 0], [0.365, 0.095, 0.337], iron);
  for (const s of [-1, 1]) {
    steel.rod([0, 1.77, 0], [s * 0.58, 2.44, 0], 0.032, brass);
    for (const x of [-0.71, 0.71])
      steel.oval([x * 0.886, 2.49, 0.212 * s], [0.025, 0.025, 0.025], brass);
    steel.box([0, 1.28, 0.256 * s], [0.576, 0.856, 0.257], 0xeb871a);
    steel.box([0, 1.24, 0.385 * s], [0.462, 0.616, 0.041], 0xfbb133);
    steel.box([0, 1.78, 0.326 * s], [0.697, 0.083, 0.43], dark, [-0.13 * s, 0, 0]);
    steel.box([0, 1.672, 0.376 * s], [0.588, 0.073, 0.105], iron);
    steel.cylinder([0, 1.116, 0.434 * s], 0.119, 0.068, dark, 20, 0.119, flat);
    light.cylinder([0, 1.116, 0.485 * s], 0.086, 0.043, 0xffd264, 24, 0.086, flat);
    glow.add([0, 1.129, 0.53 * s], 0.365, 0xff6d0d, 0.93);
    for (const dx of [-0.19, 0.19])
      for (const y of [0.989, 1.47]) steel.oval([dx, y, 0.411 * s], [0.019, 0.019, 0.019], iron);
    for (let i = 0; i < 3; i++)
      steel.box([0, 1.36 + 0.043 * i, 0.411 * s], [0.17, 0.015, 0.012], 0x563215);
    for (let i = 0; i < 2; i++)
      steel.box([0.298, 1.045 + i * 0.44, 0.28 * s], [0.065, 0.105, 0.13], iron);
    labels.add([0, 2.5, 0.21 * s], 1.35, 0.43, 'PIER 03', s === 1 ? 0 : Math.PI, {
      bg: '#102d3b',
      fg: '#ffdf9c',
      border: '#e9b561',
    });
    labels.add([0, 1.593, 0.395 * s], 0.536, 0.131, 'FERRY CALL', s === 1 ? 0 : Math.PI, {
      bg: '#102531',
    });
    labels.add([0, 0.871, 0.395 * s], 0.45, 0.124, 'F-07', s === 1 ? 0 : Math.PI, { bg: '#192a30' });
  }
  steel.cylinder([0, 2.855, 0], 0.16, 0.165, brass);
  steel.cylinder([0, 3.076, 0], 0.189, 0.048, iron);
  light.cylinder([0, 2.997, 0], 0.134, 0.173, 0xffdb78);
  glow.add([0, 3, 0], 0.89, 0xffa023, 1.09);
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6;
    steel.cylinder([0.138 * Math.sin(a), 2.99, 0.138 * Math.cos(a)], 0.012, 0.166, iron, 5);
  }
  q.finish(g, wood);
  steel.finish(g);
  light.finish(g, lit);
  glow.finish(g);
  labels.finish(g);
}

function signal(parent: Object3D) {
  const g = new Group();
  parent.add(g);
  g.userData.landmark = 'Signal';
  g.position.set(SIGNAL.x, 0, SIGNAL.z);
  const q = new Shapes(),
    lens = new Shapes(),
    shine = new Lights(),
    signs = new Signs();
  q.cylinder([0, 1.075, 0], 0.346, 0.205, iron, 10);
  q.cylinder([0, 1.376, 0], 0.244, 0.407, brass, 10, 0.156);
  q.cylinder([0, 2.624, 0], 0.112, 2.198, iron, 12, 0.089);
  for (let i = 0; i < 5; i++) {
    q.cylinder([0, 1.812 + i * 0.32, 0], 0.127, 0.324, i % 2 ? cream : 0xbc3d24);
  }
  for (const y of [3.41, 3.49, 3.644]) q.cylinder([0, y, 0], 0.2, 0.08, iron);
  q.cylinder([0, 3.762, 0], 0.369, 0.133, brass, 16);
  q.cylinder([0, 4.48, 0], 0.403, 0.105, iron, 16);
  q.cylinder([0, 4.656, 0], 0.39, 0.249, iron, 16, 0.105);
  q.cylinder([0, 4.807, 0], 0.088, 0.14, brass, 10);
  lens.cylinder([0, 4.135, 0], 0.29, 0.619, 0xffffff, 16);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    q.cylinder([0.316 * Math.cos(a), 4.106, 0.316 * Math.sin(a)], 0.02, 0.68, iron, 6);
  }
  for (let i = 0; i < 4; i++) q.ring([0, 3.936 + i * 0.13, 0], 0.291, 0.009, brass, flat);
  q.box([0, 3.085, 0.13], [0.714, 0.33, 0.063], iron);
  signs.add([0, 3.09, 0.167], 0.685, 0.277, '03', 0, {
    bg: '#19293c',
    fg: '#ffefb3',
    border: '#ffca65',
  });
  q.finish(g);
  signs.finish(g);
  const mat = new MeshBasicMaterial();
  lens.finish(g, mat);
  shine.add([0, 4.14, 0], 1.49, 0xffffff, 1.15).add([0, 4.14, 0], 3.15, 0xffffff, 0.45);
  const glow = shine.finish(g, true);
  return (f: Frame) => {
    const active = f.state === 'Called' || f.state === 'Docked';
    const pulse = f.state === 'Called' ? 0.9 + 0.33 * Math.sin(f.time * 5.1) : 1;
    glow.material.uniforms.uIntensity.value = (active ? 1.46 : 0.57) * pulse;

    mat.color.setRGB(...(weather.uSignal.value.toArray() as V));
    mat.color.multiplyScalar((active ? 1.34 : 0.65) * pulse);
  };
}

function dockLamps(parent: Object3D) {
  const q = new Shapes(),
    bulbs = new Shapes(),
    lights = new Lights();
  for (const { x, z } of lamps) {
    const y = floor(z);
    if (x === 6.4) q.rod([x, y + 4.35, z], [x, 6.46, z], 0.039, iron);
    q.cylinder([x, y + 2.21, z], 0.081, 4.42, iron, 10, 0.062);
    q.cylinder([x, y + 0.355, z], 0.167, 0.714, iron, 12, 0.131);
    for (const h of [0.1, 0.66, 3.72, 4.24]) q.cylinder([x, y + h, z], 0.151, 0.064, brass);
    q.rod([x, y + 4.334, z], [x, y + 4.334, z + 0.69], 0.057, iron);
    q.rod([x, y + 3.77, z], [x, y + 4.334, z + 0.563], 0.029, iron);
    q.cylinder([x, y + 4.258, z + 0.679], 0.339, 0.194, 0x344451, 10, 0.11);
    bulbs.cylinder([x, y + 4.042, z + 0.679], 0.139, 0.273, 0xffdf91, 12, 0.195);
    q.cylinder([x, y + 3.9, z + 0.679], 0.153, 0.065, iron);
    lights
      .add([x, y + 4.035, z + 0.679], 2.338, 0xff972d, 0.63)
      .add([x, y + 4.035, z + 0.679], 0.851, 0xffb546, 1.25);
  }
  q.finish(parent);
  bulbs.finish(parent, lit);
  lights.finish(parent);
}

export function quay(parent: Object3D) {
  dock(parent);
  callBox(parent);
  dockLamps(parent);
  return signal(parent);
}
