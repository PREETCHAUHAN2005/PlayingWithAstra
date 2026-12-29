import { Group } from 'three';
import { Shapes } from './geometry.ts';
import { floor } from '../simulation/harbour.ts';
import type { Frame } from '../simulation/world.ts';
import { clamp } from '../simulation/math.ts';

const coat = 0xffac27,
  trim = 0xca561c,
  navy = 0x182b3c,
  boot = 0x172129,
  tape = 0xffedb2,
  webbing = 0x372e27,
  brass = 0xebaa55,
  skin = 0xa55732;

// All dimensions in metres. The costume is batched by articulated joint.
function body() {
  const torso = new Group(),
    q = new Shapes();
  q.oval([0, 0.245, 0], [0.243, 0.337, 0.154], coat);
  q.cylinder([0, 0.04, 0], 0.227, 0.29, coat, 16, 0.194);
  q.cylinder([0, -0.092, 0], 0.228, 0.027, trim, 16);
  q.cylinder([0, 0.015, 0], 0.225, 0.033, tape, 16, 0.22);
  q.oval([0, 0.445, 0], [0.27, 0.132, 0.145], coat);
  q.cylinder([0, 0.555, 0], 0.093, 0.19, skin);
  // Folded storm hood and piping.
  q.oval([0, 0.486, 0.094], [0.202, 0.132, 0.152], trim);
  q.oval([0, 0.512, 0.088], [0.207, 0.118, 0.157], coat);
  q.ring([0, 0.56, 0], 0.137, 0.037, trim, [Math.PI / 2, 0, 0]);
  q.cylinder([0, 0.573, 0], 0.158, 0.046, coat, 16, 0.168);
  // Compact waxed canvas daypack with a roll top, buckle and outside pocket.
  q.box([0, 0.221, 0.196], [0.32, 0.348, 0.153], 0x143f49);
  q.oval([0, 0.08, 0.2], [0.162, 0.055, 0.078], navy);
  q.box([0, 0.157, 0.275], [0.263, 0.155, 0.044], 0x20606a);
  q.box([0, 0.218, 0.302], [0.267, 0.024, 0.012], 0x113342);
  q.rod([-0.178, 0.39, 0.204], [0.178, 0.39, 0.204], 0.061, 0x317277, 12);
  q.box([0, 0.135, 0.301], [0.086, 0.05, 0.007], 0xc7783b);
  q.box([0, 0.135, 0.306], [0.06, 0.012, 0.004], tape);
  for (const s of [-1, 1]) {
    const x = 0.104 * s;
    q.rod([0.18 * s, 0.46, -0.085], [0.185 * s, 0.17, -0.107], 0.029, webbing);
    q.rod([0.163 * s, 0.45, 0.115], [0.168 * s, 0.215, 0.197], 0.026, webbing);
    q.box([x, 0.346, 0.273], [0.039, 0.185, 0.02], webbing);
    q.box([x, 0.304, 0.289], [0.051, 0.05, 0.013], brass);
    q.box([x, 0.304, 0.297], [0.031, 0.027, 0.01], navy);
    q.box([x, 0.389, 0.21], [0.04, 0.128, 0.13], webbing);
  }
  q.finish(torso);
  const head = new Group(),
    h = new Shapes();
  head.position.y = 0.614;
  h.oval([0, 0.082, 0], [0.118, 0.152, 0.131], skin);
  h.oval([0, 0.115, 0.034], [0.13, 0.145, 0.122], 0x291d1b);
  for (const s of [-1, 1]) h.oval([0.114 * s, 0.058, -0.013], [0.024, 0.037, 0.025], skin);
  h.oval([0, 0.199, 0], [0.149, 0.104, 0.159], navy);
  h.cylinder([0, 0.17, 0], 0.151, 0.079, 0x28546a, 18, 0.145);
  h.oval([0, 0.146, -0.116], [0.151, 0.014, 0.132], navy);
  h.box([0, 0.175, 0.152], [0.079, 0.038, 0.01], trim);
  h.box([0, 0.175, 0.16], [0.052, 0.009, 0.004], tape);
  h.oval([0, 0.3, 0], [0.019, 0.013, 0.019], brass);
  h.finish(head);
  torso.add(head);
  return { torso, head };
}
function limbs(side: number, torso: Group, root: Group) {
  const hip = new Group(),
    knee = new Group(),
    arm = new Group(),
    elbow = new Group();
  root.add(hip);
  hip.add(knee);
  torso.add(arm);
  arm.add(elbow);
  hip.position.x = side * 0.113;
  knee.position.y = -0.424;
  arm.position.set(side * 0.225, 0.437, 0);
  elbow.position.y = -0.304;
  new Shapes()
    .cylinder([0, -0.207, 0], 0.081, 0.426, navy, 12, 0.105)
    .oval([0, -0.405, 0], [0.083, 0.093, 0.084], navy)
    .finish(hip);
  new Shapes()
    .cylinder([0, -0.178, 0], 0.062, 0.36, 0x273c4e, 12, 0.081)
    .cylinder([0, -0.31, 0], 0.081, 0.232, boot, 12, 0.09)
    .cylinder([0, -0.201, 0], 0.093, 0.031, trim)
    .oval([0, -0.421, -0.051], [0.092, 0.08, 0.151], boot)
    .box([0, -0.476, -0.046], [0.17, 0.039, 0.269], 0x11191f)
    .finish(knee);
  new Shapes()
    .oval([0, 0, 0], [0.091, 0.096, 0.095], coat)
    .cylinder([0, -0.154, 0], 0.068, 0.31, coat, 12, 0.089)
    .cylinder([0, -0.155, 0], 0.083, 0.045, tape)
    .oval([0, -0.308, 0], [0.073, 0.079, 0.077], coat)
    .finish(arm);
  new Shapes()
    .cylinder([0, -0.125, 0], 0.059, 0.257, coat, 12, 0.075)
    .cylinder([0, -0.25, 0], 0.063, 0.056, navy)
    .oval([0, -0.335, 0], [0.053, 0.088, 0.055], skin)
    .oval([-side * 0.035, -0.319, -0.029], [0.025, 0.051, 0.027], skin)
    .finish(elbow);
  return { side, hip, knee, arm, elbow };
}
export class Walker {
  readonly group = new Group();
  private upper = body();
  private joints = [-1, 1].map((s) => limbs(s, this.upper.torso, this.group));
  constructor() {
    this.group.add(this.upper.torso);
    this.group.visible = false;
  }
  update(f: Frame, visible: boolean, reduced: boolean) {
    this.group.visible = visible;
    if (!visible) return;
    const { x, z, yaw, pitch } = f.player;
    this.group.position.set(x, floor(z), z);
    this.group.rotation.y = yaw;
    const { phase, forward, right } = f.stride;
    const amount = Math.min(1, Math.hypot(forward, right));
    const motion = reduced ? 0 : 1;
    const sway = Math.sin(phase) * amount;
    const lift = 0.884 - 0.058 * amount * Math.cos(phase) ** 2;
    const { torso, head } = this.upper;
    torso.position.set(0.024 * sway * motion, lift + 0.004 * Math.sin(f.time * 2.7) * motion, 0);
    torso.rotation.set(-0.09 * forward, -0.095 * sway * motion, -0.045 * right);
    head.rotation.set(pitch * 0.48, 0.082 * sway * motion, 0);
    for (const { side, hip, knee, arm, elbow } of this.joints) {
      const step = Math.cos(phase) * side;
      const advance = step * 0.346 * forward;
      const lateral = step * 0.203 * right;
      const swing = Math.max(0, Math.sin(phase) * -side);
      const footZ = z - Math.cos(yaw) * advance - Math.sin(yaw) * (lateral + side * 0.113);
      const down = lift - 0.075 - 0.158 * amount * swing - (floor(footZ) - floor(z));
      const bend = Math.acos(clamp(Math.hypot(down, advance, lateral) / 0.848, 0.1, 1));
      hip.position.y = lift;
      hip.rotation.set(Math.atan2(advance, down) + bend, 0, Math.atan2(lateral, down), 'ZXY');
      knee.rotation.x = -2 * bend;
      arm.rotation.set(-0.47 * step * amount - 0.12, 0, side * (0.113 + 0.095 * amount));
      elbow.rotation.x = 0.22 + 0.39 * amount + 0.14 * step * amount;
    }
  }
}
