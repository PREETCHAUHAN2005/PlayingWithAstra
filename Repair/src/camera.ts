import { Euler, Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import {
  eye,
  floor,
  houses,
  inBlock,
  LIGHTHOUSE,
  market,
  obstacles,
  SIGNAL,
  tables,
  moorings,
} from './simulation/harbour.ts';
import { clamp, mix, smooth } from './simulation/math.ts';
import type { Frame } from './simulation/world.ts';

export type View = 'map' | 'walk' | 'inspect';
export type Target = 'F-07' | 'Signal' | 'Lighthouse';
export const targets: Target[] = ['F-07', 'Signal', 'Lighthouse'];
export interface Pose {
  position: Vector3;
  rotation: Quaternion;
  fov: number;
}
export interface ViewState {
  pose: Pose;
  target: Target;
  mode: View;
  progress: number;
  source: Pose;
  duration: number;
}

export function targetPosition(id: Target, frame: Frame) {
  switch (id) {
    case 'Signal':
      return new Vector3(SIGNAL.x, 3.85, SIGNAL.z);
    case 'Lighthouse':
      return new Vector3(LIGHTHOUSE.x, 7.31, LIGHTHOUSE.z);
    default:
      return new Vector3(frame.ship.x, 2.95, frame.ship.z);
  }
}
function look(from: Vector3, at: Vector3, fov: number): Pose {
  const matrix = new Matrix4().lookAt(from, at, new Vector3(0, 1, 0));
  return { position: from, rotation: new Quaternion().setFromRotationMatrix(matrix), fov };
}
// Clip the shoulder boom against the same footprints that constrain Walk.
// Short props can be looked over. Expansion accounts for the near plane.
const blockers = obstacles.map((b) => ({
  b,
  low: tables.includes(b) || moorings.some((p) => inBlock(p, b)),
}));
function follow(frame: Frame, aspect: number): Pose {
  const { x, z, yaw, pitch } = frame.player;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw);
  const angle = clamp(pitch - 0.21, -0.86, 0.37);
  const length = 3.55 * Math.cos(angle);
  const shoulder = aspect < 0.8 ? 0.38 : 0.77;
  const dx = sin * length + cos * shoulder,
    dz = cos * length - sin * shoulder;
  const y = floor(z) + 1.18,
    dy = -Math.sin(angle) * 3.55;
  let arm = 1;
  for (let i = 1; i <= 60; i++) {
    const t = i / 60,
      point = { x: x + dx * t, z: z + dz * t };
    const h = y + dy * t - floor(point.z);
    if (
      Math.abs(point.x) > 19.52 ||
      point.z > 19.9 ||
      h < 0.38 ||
      (h > 2.29 && inBlock(point, market, 1.05)) ||
      (h > 2.1 && houses.some((b) => inBlock(point, b, 0.93))) ||
      blockers.some(({ b, low }) => (!low || h < 1.52) && inBlock(point, b, 0.22))
    ) {
      arm = (i - 1) / 60;
      break;
    }
  }
  const close = smooth((arm - 0.06) / 0.39);
  return {
    position: new Vector3(x + dx * arm, mix(eye(z), y + dy * arm, close), z + dz * arm),
    rotation: new Quaternion().setFromEuler(new Euler(mix(pitch, angle, close), yaw, 0, 'YXZ')),
    fov: clamp(60 / Math.pow(aspect / 1.78, 0.25), 56, 81),
  };
}
function walk(frame: Frame, aspect: number): Pose {
  const { x, z, pitch, yaw } = frame.player;
  return {
    position: new Vector3(x, eye(z), z),
    rotation: new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')),
    fov: clamp(55 / Math.pow(aspect / 1.78, 0.38), 52, 82),
  };
}

const orbitRadius = { 'F-07': 18.65, Signal: 7.8, Lighthouse: 33.4 };
const ease = (u: number) => u * u * u * (10 + u * (-15 + 6 * u));
const copyPose = (p: Pose) => ({
  position: p.position.clone(),
  rotation: p.rotation.clone(),
  fov: p.fov,
});

export class CameraRig {
  readonly camera = new PerspectiveCamera(55, 1, 0.055, 360);
  readonly state: ViewState;
  readonly map = { x: 3, z: -16, zoom: 1 };
  readonly orbit = { angle: 0.49, elevation: 0.255, zoom: 1 };
  reduceMotion = false;
  thirdPerson = false;
  private switching = false;
  private playerDistance = 0;
  private arm = 1;
  get acceptsWalking() {
    return this.state.mode === 'walk' && (this.state.progress === 1 || this.switching);
  }
  get showWalker() {
    return this.thirdPerson && this.state.mode === 'walk' && this.playerDistance > 0.72;
  }
  chart = 0;
  private sourceChart = 0;
  private rotationProgress = 0;
  private steep = false;
  private elapsed = 0;
  private arch = 0;
  private roofExit?: Vector3;
  private roofEntry?: Vector3;

  constructor(frame: Frame, aspect: number) {
    this.camera.aspect = aspect;
    const pose = walk(frame, aspect);
    this.state = {
      pose,
      source: copyPose(pose),
      mode: 'walk',
      target: 'F-07',
      progress: 1,
      duration: 0,
    };
    this.apply(pose);
  }

  restart(frame: Frame) {
    this.thirdPerson = this.switching = false;
    this.home();
    this.resetOrbit('F-07');
    const pose = walk(frame, this.camera.aspect);
    Object.assign(this.state, {
      mode: 'walk',
      target: 'F-07',
      progress: 1,
      source: copyPose(pose),
      duration: 0,
    });
    this.chart = this.sourceChart = 0;
    this.apply(pose);
  }

  togglePerspective(frame: Frame) {
    if (this.state.mode !== 'walk') return;
    this.thirdPerson = !this.thirdPerson;
    // An interrupted return stays on its normal roof-safe flight path.
    this.request('walk', frame, this.state.target, true);
  }

  request(mode: View, frame: Frame, target = this.state.target, perspective = false) {
    const s = this.state;
    if (!perspective && s.mode === mode && s.target === target) return;
    this.switching = perspective && (s.progress === 1 || this.switching);
    s.source = copyPose(s.pose);
    this.sourceChart = this.chart;
    this.rotationProgress = 0;
    if (s.target !== target) this.resetOrbit(target);
    s.mode = mode;
    s.target = target;
    this.elapsed = 0;
    s.progress = 0;
    const goal = this.destination(frame);
    const d = s.source.position.distanceTo(goal.position);
    s.duration = this.reduceMotion ? 0 : clamp(0.79 + 0.006 * d, 0.82, 1.55);
    const land = (p: Vector3) => p.z > 2.9 && p.y < 10.7 && Math.abs(p.x) < 23;
    this.steep = (land(goal.position) || land(s.pose.position)) && d > 7;
    this.arch = this.steep ? 13 : Math.min(12, d * 0.43);
    // A market transition exits through the open side before it climbs.
    this.roofExit = this.door(s.pose.position);
    this.roofEntry = this.door(goal.position);
    if (this.switching) {
      s.duration = this.reduceMotion ? 0 : 0.38;
      this.arch = 0;
      this.steep = false;
      this.roofExit = this.roofEntry = undefined;
    }
    if (!s.duration) this.update(frame, 0);
  }

  select(target: Target, frame: Frame) {
    if (this.state.mode === 'inspect') this.request('inspect', frame, target);
    else if (this.state.target !== target) {
      this.resetOrbit(target);
      this.state.target = target;
    }
  }

  resetOrbit(target = this.state.target) {
    Object.assign(this.orbit, { zoom: 1, angle: target === 'Signal' ? 1.08 : 0.49, elevation: 0.255 });
  }

  private door(p: Vector3) {
    if (p.y > 4.94) return;
    if (p.x < -1.25 && p.x > -2.13 && p.z > 9.68 && p.z < 14.25) return new Vector3(-1.62, 3.55, p.z);
    if (inBlock(p, { ...market, front: 3.23 }, 0.65)) {
      const z = p.z < 8.5 ? 2.41 : 14.2;
      const x = Math.abs(p.x - market.right) < Math.abs(p.x - market.left) ? -1.45 : -17.82;
      return Math.abs(x - p.x) < Math.abs(z - p.z) || (z > 10 && p.x < -5.5)
        ? new Vector3(x, 3.6, p.z)
        : new Vector3(p.x, 3.6, z);
    }
    if (p.z > 18.83) return new Vector3(p.x, 3.6, 18.63);
    for (const b of houses) {
      if (!inBlock(p, b, 1.05)) continue;
      // Leave through an exterior face. Using unsigned distances at a
      // corner could send a path sideways into the neighbouring awning.
      const gap = Math.max(b.front - p.z, p.z - b.back, b.left - p.x, p.x - b.right);
      if (gap === b.left - p.x) return new Vector3(b.left - 1.17, 3.55, p.z);
      if (gap === p.x - b.right) return new Vector3(b.right + 1.17, 3.55, p.z);
      return new Vector3(p.x, 3.55, p.z < b.front ? b.front - 1.18 : b.back + 1.18);
    }
  }

  private mapHeight() {
    return (123 / this.map.zoom) * clamp(1.18 / this.camera.aspect, 1, 1.95);
  }

  private destination(frame: Frame): Pose {
    const { mode, target } = this.state;
    const aspect = this.camera.aspect;
    if (mode === 'walk') return this.thirdPerson ? follow(frame, aspect) : walk(frame, aspect);
    if (mode === 'map') {
      const { x, z } = this.map;
      const height = this.mapHeight();
      return look(new Vector3(x, height, z + height * 0.165), new Vector3(x, 0, z), 38);
    }
    const center = targetPosition(target, frame);
    const { angle, elevation, zoom } = this.orbit;
    const a = angle + (target === 'F-07' ? frame.ship.heading : 0);
    const radius = (orbitRadius[target] / zoom) * clamp(1.36 / aspect, 1, 1.65);
    const reach = radius * Math.cos(elevation);
    const dx = Math.sin(a),
      dz = Math.cos(a);
    let r = reach;
    if (target === 'F-07') {
      // Keep the camera on the ferry side of the lighthouse. Project the
      // island onto the orbit arm, then shorten the arm as it sweeps past.
      const x = LIGHTHOUSE.x - center.x,
        z = LIGHTHOUSE.z - center.z;
      const along = x * dx + z * dz;
      const lateral = Math.abs(x * dz - z * dx);
      const influence = 1 - smooth((lateral - 4.6) / 10.5);
      if (along > 0) r = mix(reach, Math.min(reach, Math.max(8, along - 4.6)), influence);
    }
    const p = center
      .clone()
      .add(new Vector3(dx * r, Math.sin(elevation) * radius + (reach - r) * 0.55, dz * r));
    p.y = Math.max(p.y, 2.75);
    if (target !== 'F-07') {
      const shipDistance = Math.hypot(p.x - frame.ship.x, p.z - frame.ship.z);
      p.y = Math.max(p.y, mix(8.2, 2.75, smooth((shipDistance - 4.65) / 3.6)));
    }
    // Smooth clearance envelope from the water up over the shop eaves.
    // A hard threshold here would jolt a tracking view at the shoreline.
    const onshore = smooth((p.z + 2.4) / 10.8) * smooth((30 - Math.abs(p.x)) / 8);
    const roof = 7.6 + Math.max(0, p.z - 3.2) * 0.693;
    const ridge = smooth((-p.z - 53) / 15) * 18;
    p.y = Math.max(p.y, mix(2.75, roof, onshore), ridge);
    return look(p, center, clamp(43 / Math.pow(aspect / 1.65, 0.24), 39, 57));
  }

  update(frame: Frame, dt: number) {
    const s = this.state;
    const goal = this.destination(frame);
    const distance = (p: Vector3) => Math.hypot(p.x - frame.player.x, p.z - frame.player.z);
    if (s.mode === 'walk' && this.thirdPerson) {
      // Retract immediately against a wall, then ease back to full length.
      const desired = distance(goal.position);
      this.arm = this.reduceMotion || s.progress === 0 ? desired : Math.min(desired, this.arm + dt * 5);
      if (desired > this.arm)
        goal.position.lerp(
          new Vector3(frame.player.x, eye(frame.player.z), frame.player.z),
          1 - this.arm / desired,
        );
    }
    this.playerDistance = distance(goal.position);
    if (s.progress < 1) {
      this.elapsed += dt;
      s.progress = s.duration === 0 || this.reduceMotion ? 1 : clamp(this.elapsed / s.duration, 0, 1);
    }
    this.chart = mix(this.sourceChart, s.mode === 'map' ? 1 : 0, ease(s.progress));
    if (s.progress === 1) return this.apply(goal);
    const t = s.progress,
      u = ease(t),
      a = s.source;
    let position: Vector3;
    const first = this.roofExit ? 0.23 : 0;
    const last = this.roofEntry ? 0.77 : 1;
    if (this.roofExit && t < first) position = a.position.clone().lerp(this.roofExit, ease(t / first));
    else if (this.roofEntry && t > last)
      position = this.roofEntry.clone().lerp(goal.position, ease((t - last) / (1 - last)));
    else {
      const k = ease((t - first) / (last - first));
      const from = this.roofExit ?? a.position,
        to = this.roofEntry ?? goal.position;
      const horizontal = this.steep ? smooth((k - 0.175) / 0.65) : k;
      position = from.clone().lerp(to, horizontal);
      position.y = mix(from.y, to.y, k) + 4 * k * (1 - k) * this.arch;
    }
    // A mid-flight retarget can cross the tower even when both endpoints
    // are clear. Keep the flight above its lantern and mast in that case.
    const towerDistance = Math.hypot(position.x - LIGHTHOUSE.x, position.z - LIGHTHOUSE.z);
    position.y = Math.max(position.y, 17.45 * (1 - smooth((towerDistance - 2.1) / 2.5)));
    // Tilt into a chart early, then hold it while descending. Interpolating
    // the remaining arc handles moving targets crossing the +/- pi seam.
    const tilt = (v: number) => (5 * v) / (1 + 4 * v);
    const turn = s.mode === 'map' ? tilt(u) : mix(u, 1 - tilt(1 - u), this.sourceChart);
    const increment = clamp(
      (turn - this.rotationProgress) / Math.max(1e-12, 1 - this.rotationProgress),
      0,
      1,
    );
    this.rotationProgress = turn;
    this.playerDistance = distance(position);
    const rotation = s.pose.rotation.clone().slerp(goal.rotation, increment);
    // The rising arc is not the chord between its endpoints. Acquire the
    // live bearing along that arc, preserving the displayed pose at t = 0.
    // From high above the quay a plain endpoint slerp looks past the boat.
    if (s.mode === 'inspect') {
      const center = targetPosition(s.target, frame);
      const bearing = look(position, center, goal.fov).rotation;
      const horizontal = Math.hypot(position.x - center.x, position.z - center.z);
      const weight = ease(Math.min(1, t * 2.2)) * smooth(horizontal / 4);
      rotation.slerp(bearing, weight);
    }
    this.apply({ position, rotation, fov: mix(a.fov, goal.fov, u) });
  }

  private apply(p: Pose) {
    this.state.pose = p;
    const c = this.camera;
    c.position.copy(p.position);
    c.quaternion.copy(p.rotation);
    c.fov = p.fov;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  resize(aspect: number) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  drag(dx: number, dy: number, height: number) {
    if (this.state.mode === 'map') {
      const scale = (this.mapHeight() * 0.7) / height;
      this.map.x = clamp(this.map.x - dx * scale, -35, 35);
      this.map.z = clamp(this.map.z - dy * scale, -52, 18);
    } else if (this.state.mode === 'inspect') {
      this.orbit.angle -= dx * 0.006;
      this.orbit.elevation = clamp(this.orbit.elevation + dy * 0.005, -0.035, 1.32);
    }
  }
  zoom(factor: number) {
    if (this.state.mode === 'map') this.map.zoom = clamp(this.map.zoom * factor, 0.76, 3.4);
    if (this.state.mode === 'inspect') this.orbit.zoom = clamp(this.orbit.zoom * factor, 0.66, 2.18);
  }
  home() {
    Object.assign(this.map, { x: 3, z: -16, zoom: 1 });
  }
}
