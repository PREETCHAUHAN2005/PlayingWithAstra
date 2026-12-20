import { Color, InstancedMesh, Object3D } from 'three';
import { market, posts, tables } from '../simulation/harbour.ts';
import { randomStream } from '../simulation/math.ts';
import { Shapes } from './geometry.ts';
import type { V } from './geometry.ts';
import { Lights, Signs } from './details.ts';
import { cloth, lit, paint, wood } from './materials.ts';

const timber = 0x593b30,
  rust = 0xa95f38,
  metal = 0x27343b,
  red = 0xcf3d22,
  ivory = 0xffe6bd;
function awning(parent: Object3D) {
  const tarp = new Shapes(),
    q = new Shapes();
  const start = market.left - 0.57,
    end = -2.063,
    peak = 8.32,
    front = 3.28,
    back = 13.36;
  const h = (z: number) => 6.11 - Math.abs(z - peak) * 0.199;
  const color = (i: number) => (i % 2 ? ivory : red);
  const height = (x: number, z: number) => h(z) - 0.083 * Math.sin(((x - start) * Math.PI) / 4.55) ** 2;
  const width = (end - start) / 28;
  for (let i = 0; i < 28; i++) {
    const x = start + i * width,
      u = x + width;
    for (let j = 0; j < 2; j++) {
      const z = j === 0 ? front : peak,
        v = j === 0 ? peak : back;
      tarp.quad(
        [x, height(x, z), z],
        [x, height(x, v), v],
        [u, height(u, v), v],
        [u, height(u, z), z],
        color(i),
        true,
      );
    }
    for (const z of [front, back]) {
      const p = (s: number, top: boolean): V => [
        x + s * width,
        height(x + s * width, z) - (top ? 0 : 0.44 + 0.122 * Math.sin(Math.PI * s)),
        z + (top ? 0 : 0.065 * Math.cos(2 * Math.PI * s)),
      ];
      for (let k = 0; k < 5; k++)
        tarp.quad(
          p(k / 5, true),
          p((k + 1) / 5, true),
          p((k + 1) / 5, false),
          p(k / 5, false),
          color(i),
          true,
        );
    }
  }
  for (const x of [start, end]) {
    for (let i = 0; i < 20; i++) {
      const z = front + ((back - front) * i) / 20;
      function p(s: number, top: boolean): V {
        const v = z + ((back - front) * s) / 20;
        return [
          x + (top ? 0 : 0.059 * Math.sin(Math.PI * s)),
          height(x, v) - (top ? 0 : 0.492 + 0.12 * Math.sin(Math.PI * s)),
          v,
        ];
      }
      for (let j = 0; j < 5; j++)
        tarp.quad(
          p(j / 5, true),
          p((j + 1) / 5, true),
          p((j + 1) / 5, false),
          p(j / 5, false),
          color(i),
          true,
        );
    }
  }
  for (const p of posts) {
    const { x, z } = p;
    q.box([x, 3.48, z], [0.16, 3.81, 0.16], timber);
    q.box([x, 1.867, z], [0.234, 0.463, 0.234], metal);
    for (const y of [2.13, 4.31, 4.54, 4.88]) q.box([x, y, z], [0.188, 0.108, 0.188], 0x96704d);
    q.rod([x, 4.265, z], [x, 5.031, z < 7 ? front : back], 0.066, rust);
    q.rod([x, 4.627, z], [x + (x < -15 ? 1 : -1), 5.24, z], 0.053, rust);
    if (z > 7) continue;
    q.rod([x, 5.035, front], [x, 6.025, peak], 0.069, timber);
    q.rod([x, 6.025, peak], [x, 5.035, back], 0.069, timber);
    q.rod([x, 5.228, z], [x, 5.228, 12.46], 0.079, timber);
    q.rod([x, 5.225, peak], [x, 6.042, peak], 0.06, rust);
  }
  for (const z of [front, 4.66, peak, 12.31, back])
    q.rod([start, h(z) - 0.117, z], [end, h(z) - 0.117, z], 0.066, timber);
  tarp.finish(parent, cloth).layers.enable(1);
  q.finish(parent, wood);
}

export function festoon(
  q: Shapes,
  bulbs: Shapes,
  lights: Lights,
  a: V,
  b: V,
  count: number,
  sag: number,
  size = 1,
) {
  const point = (t: number): V => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag,
    a[2] + (b[2] - a[2]) * t,
  ];
  q.wire(a, b, sag, 0.012 * size, 0x101d21, 28);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = point((i + 0.5) / count);
    q.cylinder([x, y - 0.06 * size, z], 0.038 * size, 0.112 * size, metal, 6);
    bulbs.oval([x, y - 0.161 * size, z], [0.051 * size, 0.086 * size, 0.051 * size], 0xffeb9a);
    lights
      .add([x, y - 0.16 * size, z], 0.612 * size, 0xff9e35, 0.91)
      .add([x, y - 0.16 * size, z], 0.203 * size, 0xffce62, 0.96);
  }
}

export function crate(
  q: Shapes,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: number,
) {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1])
      q.box([x + s * (w / 2 - 0.038), y + h * 0.5, z + t * (d / 2 - 0.038)], [0.08, h, 0.08], color);
    for (let i = 0; i < 3; i++) {
      const level = y + h * (0.18 + i * 0.303);
      q.box([x, level, z + s * d * 0.5], [w, h * 0.235, 0.042], color);
      q.box([x + s * w * 0.5, level, z], [0.049, h * 0.235, d], color);
    }
  }
  q.box([x, y + 0.035, z], [w, 0.071, d], timber);
}

function fishStall(parent: Object3D) {
  const q = new Shapes(),
    rack = new Shapes(),
    ice = new Shapes(),
    signs = new Signs(),
    lights = new Lights();
  const rand = randomStream(7413);
  const fish = new Shapes(),
    models: V[] = [];
  const sections = [
    [-0.202, 0.012],
    [-0.087, 0.062],
    [0.047, 0.074],
    [0.153, 0.056],
    [0.214, 0.007],
  ];
  const v = (index: number, k: number): V => {
    const [x, r] = sections[index],
      a = (k * Math.PI) / 3;
    return [x, 0.81 * r * Math.sin(a), r * Math.cos(a)];
  };
  for (let j = 0; j < 6; j++) {
    for (let i = 1; i < sections.length; i++)
      fish.quad(
        v(i - 1, j),
        v(i, j),
        v(i, j + 1),
        v(i - 1, j + 1),
        [0xbdd6de, 0x8eadbd, 0x367697, 0x417a94, 0xabc3d3, 0xcde4e5][j],
      );
  }
  fish.quad(
    [0.088, 0.054, -0.019],
    [0.075, 0.042, 0.038],
    [0.043, 0.054, 0.01],
    [0.002, 0.062, -0.02],
    0x528092,
    true,
  );
  fish.quad(
    [0.077, 0.031, -0.068],
    [-0.067, 0.035, -0.115],
    [-0.081, 0.022, -0.088],
    [-0.159, 0.021, -0.051],
    0x497994,
    true,
  );
  fish.quad([-0.14, 0, 0], [-0.288, 0, 0.073], [-0.25, 0.043, 0], [-0.297, 0, -0.076], 0x659bad, true);
  fish.spot([0.131, 0.044, 0.001], [0.018, 0.013, 0.018], 0x0b1720);
  fish.spot([0.135, 0.051, 0.005], [0.007, 0.008, 0.008], ivory);
  for (const table of tables) {
    const x = (table.left + table.right) / 2,
      z = (table.front + table.back) / 2,
      w = table.right - table.left;
    for (let j = 0; j < w; j += 1.49)
      for (const s of [-1, 1]) {
        rack.box([table.left + 0.173 + j, 2.073, z + s * 0.431], [0.119, 0.861, 0.119], 0x694639);
      }
    rack.box([x, 2.36, z], [w, 0.222, 1.108], 0x713d27);
    rack.box([x, 2.496, z], [w + 0.047, 0.099, 1.21], 0x98684a);
    const n = Math.max(1, Math.floor(w / 1.14));
    for (let k = 0; k < n; k++) {
      const tx = table.left + ((k + 0.5) * w) / n;
      const color = [0x17677a, 0xce4925, 0x237a74, 0xe89322][k % 4];
      crate(q, tx, 2.546, z, w / n - 0.11, 0.994, 0.227, color);
      q.box([tx, 2.653, z], [w / n - 0.18, 0.105, 0.848], 0xa4bdc9);
      for (let j = 0; j < 15; j++)
        q.box(
          [tx + (rand() - 0.5) * 0.912, 2.718, z + (rand() - 0.5) * 0.83],
          [0.087, 0.092, 0.105],
          0xc1e5eb,
          [rand(), rand(), rand()],
        );
      for (let j = 0; j < 12; j++) {
        const px = tx + ((j % 2) - 0.5) * 0.486 + (rand() - 0.5) * 0.095,
          pz = z + Math.floor(j / 2) * 0.143 - 0.357;
        models.push([px, 2.756 + rand() * 0.037, pz]);
      }
      if (k % 2 === 0) crate(rack, tx, 1.644, z, 1.06, 0.96, 0.481, k % 3 ? rust : 0x9a794b);
    }
  }
  const instances = new InstancedMesh(fish.geometry(), paint, models.length),
    model = new Object3D();
  models.forEach((p, i) => {
    model.position.set(...p);
    model.rotation.set(rand() * 0.181, (rand() - 0.55) * 0.471 + (i % 2 ? 0 : Math.PI), rand() * 0.092);
    instances.setColorAt(
      i,
      new Color([0xcfe7e1, 0xffab83, 0x509ad1, 0xa3a6e1, 0xdddfde][Math.floor(i / 12) % 5]),
    );
    model.scale.setScalar(0.79 + rand() * 0.24);
    model.updateMatrix();
    instances.setMatrixAt(i, model.matrix);
  });
  instances.computeBoundingSphere();
  instances.layers.set(3);
  parent.add(instances);
  // Painted boards, ropes, hanging scales and baskets mark the covered stalls.
  rack.box([-6.57, 3.91, 4.166], [1.98, 0.538, 0.108], timber);
  signs.add([-6.57, 3.91, 4.228], 1.9, 0.51, 'FISH MARKET', 0, {
    fg: '#f8daa2',
    bg: '#174c53',
    border: '#daab69',
    serif: true,
  });
  for (const x of [-7.29, -5.85]) rack.rod([x, 4.15, 4.167], [x, 5.112, 4.167], 0.017, 0x956536);
  for (const [x, z] of [
    [-10.3, 4.99],
    [-5.1, 8.67],
    [-9.46, 8.514],
  ]) {
    q.rod([x, 5.31, z], [x, 4.09, z], 0.012, 0x553324);
    q.cylinder([x, 3.931, z], 0.188, 0.103, 0x224859, 16, 0.19, [Math.PI / 2, 0, 0]);
    q.cylinder([x, 3.931, z + 0.057], 0.151, 0.035, ivory, 16, 0.151, [Math.PI / 2, 0, 0]);
    q.rod([x, 3.931, z + 0.079], [x - 0.074, 4.018, z + 0.079], 0.013, 0x8e3924);
    for (const s of [-1, 1]) q.rod([x, 3.74, z], [x + s * 0.24, 3.264, z], 0.009, metal, 4);
    q.cylinder([x, 3.244, z], 0.157, 0.093, 0x73929c, 16, 0.29);
  }
  for (let j = 0; j < 3; j++) {
    const x = -3.11 - j * 0.766,
      z = 5.728 + j * 0.012,
      y = 1.69;
    q.cylinder([x, y + 0.236, z], 0.258, 0.471, 0x996332, 16, 0.316);
    for (let i = 0; i < 8; i++)
      q.cylinder([x, y + i * 0.061, z], 0.276 + i * 0.009, 0.038, 0xd6a263, 14);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.5236;
      q.rod(
        [x + Math.cos(a) * 0.281, y, z + Math.sin(a) * 0.281],
        [x + Math.cos(a) * 0.333, y + 0.43, z + Math.sin(a) * 0.333],
        0.011,
        0x5c422b,
        4,
      );
    }
  }
  // A hurricane lantern hangs from the front beam.
  q.rod([-2.613, 5.126, 4.009], [-2.613, 4.229, 4.009], 0.012, metal, 6);
  q.ring([-2.613, 4.158, 4.009], 0.079, 0.014, metal);
  q.cylinder([-2.613, 4.042, 4.009], 0.164, 0.132, metal, 12, 0.082);
  q.cylinder([-2.613, 3.627, 4.009], 0.154, 0.096, metal);
  ice.cylinder([-2.613, 3.815, 4.009], 0.127, 0.361, 0xffc252, 12, 0.105);
  for (let i = 0; i < 7; i++) {
    const x = -2.613 + 0.129 * Math.sin((6.28 * i) / 7),
      z = 4.009 + 0.129 * Math.cos((6.28 * i) / 7);
    q.rod([x, 3.646, z], [x, 4.014, z], 0.011, metal, 4);
  }
  for (const y of [3.716, 3.919]) q.ring([-2.613, y, 4.009], 0.13, 0.009, 0x8d5422, [Math.PI / 2, 0, 0]);
  lights
    .add([-2.613, 3.807, 4.009], 1.33, 0xff7526, 1.1)
    .add([-2.613, 3.807, 4.009], 0.49, 0xffda7d, 1.16);
  for (const z of [6.393, 11.24]) {
    festoon(q, ice, lights, [-16.15, 5.08, z], [-2.84, 5.08, z], 10, 0.635, 1.1);
    for (const x of [-14.5, -10.31, -6.47]) {
      q.rod([x, 5.32, z], [x, 4.22, z], 0.018, metal);
      q.cylinder([x, 4.18, z], 0.304, 0.195, 0x234253, 12, 0.082);
      ice.oval([x, 4.071, z], [0.107, 0.132, 0.107], 0xffc974);
      lights.add([x, 4.028, z], 1.62, 0xff9a2e, 0.873);
    }
  }
  // The high cable continues to the quay lamp, leaving the ferry silhouette clear.
  festoon(q, ice, lights, [-2.82, 5.046, 4.396], [6.4, 6.36, 2.1], 13, 0.643, 0.79);
  rack.finish(parent, wood);
  q.finish(parent);
  ice.finish(parent, lit).layers.enable(1);
  lights.finish(parent).layers.enable(1);
  signs.finish(parent);
}

export function fishMarket(parent: Object3D) {
  awning(parent);
  fishStall(parent);
}
