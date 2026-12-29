function recorder() {
  const pose = (p) => ({ xyz: p.position.toArray(), q: p.rotation.toArray(), fov: p.fov });
  window.readPose = (tag) => {
    const { world: w, rig: r } = qa,
      s = r.state,
      c = r.camera;
    return {
      tag,
      ms: performance.now(),
      tick: w.tick,
      state: w.ferry.state,
      mode: s.mode,
      target: s.target,
      progress: s.progress,
      duration: s.duration,
      aspect: c.aspect,
      verticalScale: c.projectionMatrix.elements[5],
      horizontalScale: c.projectionMatrix.elements[0],
      pose: { xyz: c.position.toArray(), q: c.quaternion.toArray(), fov: c.fov },
      source: pose(s.source),
      player: { ...w.player },
      map: { ...r.map },
      orbit: { ...r.orbit },
      lock: !!document.pointerLockElement,
      screen: [innerWidth, innerHeight],
      red: r.reduceMotion,
      frame: qa.harbour.renderer.info.render.frame,
    };
  };
}
function difference(a, b) {
  const norm = (v, w, sign = 1) => Math.hypot(...v.map((n, i) => n - sign * w[i]));
  const rad = 4 * Math.asin(Math.min(1, Math.min(norm(a.q, b.q), norm(a.q, b.q, -1)) / 2));
  return { metres: norm(a.xyz, b.xyz), degrees: (rad * 180) / Math.PI, vFov: Math.abs(a.fov - b.fov) };
}
const maxDiff = (values) =>
  Object.fromEntries(
    ['metres', 'degrees', 'vFov'].map((k) => [k, Math.max(0, ...values.map((v) => v[k]))]),
  );
function analyse(before, after, frames) {
  const deltas = frames.map((f, i) => difference((i ? frames[i - 1] : after).pose, f.pose));
  return {
    before,
    after,
    instant: difference(before.pose, after.pose),
    origin: difference(before.pose, after.source),
    next: deltas.slice(0, 3),
    maxFirstThree: maxDiff(deltas.slice(0, 3)),
    maxStep: maxDiff(deltas),
    frameCount: frames.length,
  };
}
module.exports = { recorder, difference, maxDiff, analyse };
