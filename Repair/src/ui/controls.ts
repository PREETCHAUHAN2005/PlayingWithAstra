import { Vector3 } from 'three';
import type { CameraRig, Target, View } from '../camera.ts';
import { targetPosition, targets } from '../camera.ts';
import type { World, Frame } from '../simulation/world.ts';
import type { FixedClock } from '../simulation/clock.ts';
import type { Harbour, Quality } from '../render/scene.ts';
import type { Soundscape } from '../audio.ts';
import { SWITCH, distance, market, inBlock } from '../simulation/harbour.ts';
import { icon, icons } from './icons.ts';

export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => el<HTMLInputElement>(id);
const write = (element: HTMLElement, text: string) => {
  if (element.textContent !== text) element.textContent = text;
};
const visible = (element: HTMLElement, show: boolean) => {
  if (element.hidden !== show) return;
  if (!show && element.contains(document.activeElement)) {
    // Preserve keyboard modality before display:none drops focus on BODY.
    el('world').focus({ preventScroll: true });
  }
  element.hidden = !show;
};
const all = (selector: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const project = new Vector3();
interface Pointer {
  x: number;
  y: number;
  moved: number;
}

export function controls(
  world: World,
  rig: CameraRig,
  harbour: Harbour,
  sound: Soundscape,
  clock: FixedClock,
) {
  icons();
  const canvas = el<HTMLCanvasElement>('world');
  const keys = new Set<string>(),
    pointers = new Map<number, Pointer>();
  const held = new Map<number, string>();
  const labels = all('[data-target]'),
    modes = all('[data-mode]');
  let frame = world.render(),
    notice = '',
    expires = 0;
  let lastAction = '',
    hasMoved = false;
  const options = el<HTMLDialogElement>('options'),
    guide = el<HTMLDialogElement>('guide');
  const marker = el('switch'),
    hint = el('hint'),
    subject = el('subject'),
    action = el('action');
  const reduce = input('reduce'),
    touch = input('touch'),
    debug = input('debug');
  touch.checked = matchMedia('(pointer:coarse)').matches;
  rig.reduceMotion = reduce.checked = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const locked = () => document.pointerLockElement === canvas;
  const isMenu = () => options.open || guide.open;
  const release = () => {
    keys.clear();
    pointers.clear();
    held.clear();
  };
  function unlock() {
    if (locked()) document.exitPointerLock();
  }
  function resize() {
    release();
    rig.resize(harbour.fixedBuffer ? 16 / 9 : innerWidth / innerHeight);
    harbour.resize(innerWidth, innerHeight);
  }
  function notify(message: string, duration = 3.8) {
    notice = message;
    expires = world.tick + duration * 60;
    write(el('status'), message);
    write(hint, message);
  }
  function change(mode: View, target = rig.state.target) {
    if (mode !== 'walk') unlock();
    release();
    expires = 0;
    rig.request(mode, frame, target);
    el('app').dataset.view = mode;
    for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    write(
      el('status'),
      mode === 'inspect' ? 'Inspecting ' + target : mode === 'map' ? 'Harbour map' : 'Walking',
    );
  }
  function cycle(offset: number) {
    const next = targets[(targets.indexOf(rig.state.target) + offset + targets.length) % targets.length];
    rig.select(next, frame);
    if (rig.state.mode === 'map') rig.home();
  }
  function call() {
    if (world.call()) {
      notify('Called · F-07 is on the way', 3.5);
      visible(action, false);
    } else if (!world.inReach) notify('Move closer to the amber call box');
  }
  async function toggle() {
    await sound.toggle();
    const b = el('sound');
    b.innerHTML = icon(sound.enabled ? 'sound' : 'muted');
    b.setAttribute('aria-pressed', String(sound.enabled));
    const title = sound.enabled ? 'Mute sound' : 'Enable sound';
    b.title = title + ' (M)';
    b.setAttribute('aria-label', title);
    if (sound.unavailable) notify('Audio is unavailable in this browser');
  }
  function resetView() {
    if (rig.state.mode === 'map') rig.home();
    else rig.resetOrbit();
  }
  function dialog(d: HTMLDialogElement) {
    unlock();
    release();
    d.showModal();
  }
  for (const d of [options, guide]) {
    d.querySelector<HTMLButtonElement>('.close')!.onclick = () => d.close();
    d.onclose = release;
    d.addEventListener('click', (e) => {
      if (e.target !== d) return;
      const b = d.getBoundingClientRect();
      if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
        d.close();
    });
  }
  el('settings').onclick = () => dialog(options);
  el('help').onclick = () => dialog(guide);
  el('sound').onclick = toggle;
  function perspective() {
    if (rig.state.mode !== 'walk') return;
    rig.togglePerspective(frame);
    write(el('status'), rig.thirdPerson ? 'Third-person view' : 'First-person view');
  }
  el('perspective').onclick = perspective;
  input('volume').oninput = (e) => sound.setVolume(Number((e.target as HTMLInputElement).value) / 100);
  reduce.onchange = () => (rig.reduceMotion = reduce.checked);
  el<HTMLSelectElement>('quality').onchange = (e) => {
    harbour.quality = (e.target as HTMLSelectElement).value as Quality;
    resize();
  };
  el('plus').onclick = () => rig.zoom(1.22);
  el('minus').onclick = () => rig.zoom(1 / 1.22);
  el('reset').onclick = resetView;
  el('prev').onclick = () => cycle(-1);
  el('next').onclick = () => cycle(1);
  subject.onclick = () => (rig.state.mode === 'map' ? change('inspect') : cycle(1));
  marker.onclick = () => (rig.state.mode === 'map' ? change('walk') : call());
  action.onclick = call;
  for (const b of modes) b.onclick = () => change(b.dataset.mode as View);
  for (const b of labels)
    b.onclick = () => {
      const target = b.dataset.target as Target;
      if (rig.state.target === target) change('inspect', target);
      else rig.select(target, frame);
    };
  for (const b of all('[data-hold]')) {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      held.set(e.pointerId, b.dataset.hold!);
    };
    b.onlostpointercapture = (e) => held.delete(e.pointerId);
    b.onclick = (e) => {
      if (e.detail === 0) {
        keys.add(b.dataset.hold!);
        setTimeout(() => keys.delete(b.dataset.hold!), 170);
      }
    };
  }
  const denied = () => notify('Drag to look · Pointer capture unavailable');
  document.addEventListener('pointerlockerror', denied);
  document.addEventListener('pointerlockchange', () => {
    release();
    el('reticle').hidden = !locked();
  });
  el('lock').onclick = async () => {
    options.close();
    change('walk');
    canvas.focus();
    try {
      await canvas.requestPointerLock();
    } catch {
      denied();
    }
  };
  window.addEventListener('blur', () => {
    release();
    unlock();
  });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    release();
    unlock();
    clock.rebase();
    sound.setHidden(document.hidden);
  });
  window.addEventListener('keydown', (e) => {
    if (harbour.fixedBuffer || isMenu() || e.metaKey || e.ctrlKey || e.altKey) return;
    const code = e.code;
    if (code.startsWith('Arrow') || ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Equal', 'Minus'].includes(code))
      e.preventDefault();
    if (e.repeat) return;
    keys.add(code);
    switch (code) {
      case 'Digit1':
        change('map');
        break;
      case 'Digit2':
        change('walk');
        break;
      case 'Digit3':
        change('inspect');
        break;
      case 'KeyE':
        call();
        break;
      case 'KeyV':
        perspective();
        break;
      case 'KeyQ':
        if (rig.state.mode !== 'walk') cycle(1);
        break;
      case 'KeyM':
        void toggle();
        break;
      case 'KeyH':
        dialog(guide);
        break;
      case 'Escape':
        if (locked()) unlock();
        else if (rig.state.mode !== 'walk') change('walk');
        break;
      case 'Equal':
      case 'NumpadAdd':
        rig.zoom(1.18);
        break;
      case 'Minus':
      case 'NumpadSubtract':
        rig.zoom(1 / 1.18);
        break;
      case 'Home':
        resetView();
        break;
      case 'Backquote':
        debug.checked = !debug.checked;
        break;
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.onwheel = (e) => {
    if (rig.state.mode === 'walk') return;
    e.preventDefault();
    rig.zoom(Math.exp(-Math.sign(e.deltaY) * 0.13));
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || locked()) return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
  };
  const spread = () => {
    const [a, b] = Array.from(pointers.values());
    return Math.max(2, Math.hypot(a.x - b.x, a.y - b.y));
  };
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p && !locked()) return;
    const dx = p ? e.clientX - p.x : e.movementX,
      dy = p ? e.clientY - p.y : e.movementY;
    if (p) {
      const before = pointers.size === 2 ? spread() : 0;
      p.moved += Math.hypot(dx, dy);
      p.x = e.clientX;
      p.y = e.clientY;
      if (before) {
        rig.zoom(spread() / before);
        for (const point of pointers.values()) point.moved = 10;
        return;
      }
    }
    if (rig.state.mode === 'walk') world.look(-dx * 0.0036, -dy * 0.0036);
    else rig.drag(dx, dy, innerHeight);
  };
  canvas.onpointerup = (e) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!p || p.moved >= 5 || rig.state.progress < 1) return;
    const target = harbour.pick(
      rig.camera,
      (2 * e.clientX) / innerWidth - 1,
      1 - (2 * e.clientY) / innerHeight,
    );
    if (target === 'Call box') {
      if (rig.state.mode === 'walk') call();
      else change('walk');
    } else if (target) change('inspect', target);
  };
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  function read() {
    const down = (code: string) => +(keys.has(code) || Array.from(held.values()).includes(code));
    const right = down('ArrowRight') - down('ArrowLeft'),
      up = down('ArrowUp') - down('ArrowDown');
    const x = down('KeyD') - down('KeyA'),
      z = down('KeyW') - down('KeyS');
    const walking = rig.acceptsWalking;
    if (walking && (x || z)) hasMoved = true;
    if (!walking && rig.state.mode !== 'walk' && (right || up || x || z)) {
      const sign = rig.state.mode === 'map' ? -1 : 1;
      rig.drag((x + right) * 5 * sign, (z + up) * 5, innerHeight);
    }
    return {
      forward: walking ? z : 0,
      right: walking ? x : 0,
      yaw: walking ? -right : 0,
      pitch: walking ? up : 0,
      run: !!(down('ShiftLeft') || down('ShiftRight')),
    };
  }

  function place(b: HTMLElement, v: Vector3, y = -100, offset = 0) {
    v.project(rig.camera);
    const walkMarker = b === marker && rig.state.mode === 'walk';
    const x = ((v.x + 1) * innerWidth) / 2 + offset;
    let top = ((1 - v.y) * innerHeight) / 2;
    const margin = walkMarker ? 62 : 30;
    const ok =
      v.z < 1 &&
      v.z > -1 &&
      x > margin &&
      x < innerWidth - margin &&
      top > (walkMarker ? -28 : 54) &&
      top < innerHeight - 42;
    if (walkMarker) {
      // As the box comes closer, keep the distance label below the header.
      const headerBottom = innerWidth <= 700 ? 63 : Math.min(46, Math.max(18, innerWidth * 0.0245)) + 53;
      top = Math.max(top, headerBottom + 69);
    }
    visible(b, ok);
    if (ok)
      b.style.transform =
        'translate(' + Math.round(x) + 'px,' + Math.round(top) + 'px) translate(-50%,' + y + '%)';
    return ok;
  }

  function display(f: Frame) {
    frame = f;
    const { mode, target, progress } = rig.state;
    const walk = mode === 'walk',
      map = mode === 'map',
      settled = progress > 0.965;
    const near = world.inReach;
    const dist = Math.round(distance(f.player, SWITCH));
    const free = f.state === 'Cruising';
    const direction = el('direction');
    const area = walk
      ? inBlock(f.player, market)
        ? 'Fish market'
        : f.player.z > 10
          ? 'Market lane'
          : 'Pier 03'
      : map
        ? 'Harbour map'
        : 'Inspection';
    write(el('locale'), area + ' · Konkan Coast');
    const view = el('perspective');
    visible(view, walk);
    if (view.getAttribute('aria-pressed') !== String(rig.thirdPerson)) {
      el('app').dataset.perspective = rig.thirdPerson ? 'third' : 'first';
      view.setAttribute('aria-pressed', String(rig.thirdPerson));
      view.title = rig.thirdPerson
        ? 'Third person · Switch to first person (V)'
        : 'First person · Switch to third person (V)';
      write(el('view-name'), rig.thirdPerson ? 'TPP' : 'FPP');
    }
    visible(el('pad'), walk && touch.checked);
    visible(el('zoom'), !walk);
    visible(el('selection'), !walk && settled);
    const canCall = settled && walk && near && free;
    visible(action, canCall);
    if (canCall && !lastAction) {
      action.innerHTML = '<kbd>E</kbd> Call F-07';
      lastAction = 'call';
      write(el('status'), 'Call box in reach. Press E to call F-07.');
    } else if (!canCall) lastAction = '';
    const showMarker = settled && (map || (walk && !near && free));
    const compact = innerWidth <= 600;
    const onScreen =
      showMarker &&
      place(
        marker,
        project.set(SWITCH.x, map ? 1 : 4.29, SWITCH.z),
        map ? -50 : -100,
        map ? (compact ? -73 : -99) : 0,
      );
    if (!showMarker) visible(marker, false);
    if (onScreen)
      write(marker.querySelector<HTMLElement>('.tag')!, map ? 'Call box' : 'Call box · ' + dist + ' m');
    if (walk && settled && free && !near && !onScreen) {
      const side =
        (SWITCH.x - f.player.x) * Math.cos(f.player.yaw) -
          (SWITCH.z - f.player.z) * Math.sin(f.player.yaw) >
        0;
      write(direction, side ? 'Call box  →' : '←  Call box');
      direction.style.right = side ? '18px' : 'auto';
      direction.style.left = side ? 'auto' : '18px';
      visible(direction, true);
    } else visible(direction, false);
    for (const label of labels) {
      const id = label.dataset.target as Target;
      if (map && settled) {
        if (id === 'Signal') place(label, targetPosition(id, f), -50, compact ? 76 : 132);
        else if (id === 'Lighthouse') place(label, targetPosition(id, f), -50, 82);
        else place(label, targetPosition(id, f).add(project.set(0, 0, -3.05)));
        label.setAttribute('aria-pressed', String(id === target));
        write(
          label.querySelector<HTMLElement>('.tag')!,
          id === 'F-07' ? id + ' · ' + f.state : id === 'Signal' && !compact ? 'Pier 03 · ' + id : id,
        );
      } else visible(label, false);
    }
    visible(el('chart-info'), map && settled);
    if (map && settled) {
      place(el('you'), project.set(f.player.x, 2, f.player.z), -24);
      const len =
        (5 / (rig.camera.position.y * 1.014 * Math.tan((rig.camera.fov * Math.PI) / 360))) * innerHeight;
      el('scale').style.width = len + 'px';
    } else visible(el('you'), false);
    if (!walk) {
      const text = target === 'F-07' ? target + ' · ' + f.state : target;
      if (subject.dataset.current !== text + mode) {
        subject.dataset.current = text + mode;
        subject.innerHTML = text + (map ? ' <span>Inspect</span>' : '');
        subject.setAttribute(
          'aria-label',
          map ? 'Inspect ' + target : 'Next landmark. Viewing ' + target,
        );
      }
    }
    let message = '';
    if (world.tick < expires) message = notice;
    else if (!free && walk)
      message =
        f.state === 'Called'
          ? touch.checked
            ? 'F-07 inbound · Tap Inspect to follow'
            : 'F-07 inbound · 3 to inspect'
          : f.state === 'Docked'
            ? 'F-07 docked at Pier 03'
            : 'F-07 departing';
    else if (walk && !near && !hasMoved && f.time < 22)
      message = touch.checked
        ? 'Use the pad to reach the amber bell'
        : 'WASD to reach the amber bell · Drag to look';
    else if (map)
      message =
        f.state === 'Called' ? 'Select F-07 to follow it to Pier 03' : 'Select a marker · Drag to pan';
    else if (!walk)
      message = touch.checked ? 'Drag to orbit · Pinch to zoom' : 'Drag to orbit · Scroll to zoom';
    write(hint, settled ? message : '');
    hint.classList.toggle('notice', world.tick < expires || (!free && walk));
    visible(el('diagnostics'), debug.checked);
    if (debug.checked) {
      const { calls, triangles } = harbour.renderer.info.render;
      write(
        el('diagnostics'),
        [
          'Tick ' +
            world.tick +
            ' · ' +
            mode +
            ' · ' +
            target +
            ' · ' +
            Math.round(progress * 100) +
            '%',
          'F-07 ' + f.state + ' · ' + f.ship.speed.toFixed(2) + ' m/s',
          'Events ' +
            world.ferry.eventId +
            ' · Arrivals ' +
            world.ferry.arrivals +
            ' · Bells ' +
            sound.bells,
          'Frame ' + clock.interval.toFixed(2) + ' ms · Dropped ' + clock.dropped.toFixed(2) + ' s',
          'Draws ' + calls + ' · Triangles ' + triangles + ' · ' + harbour.quality,
        ].join('\n'),
      );
    }
  }
  resize();
  return {
    display,
    read,
    change,
    release,
    notify,
    resize,
    restart() {
      release();
      hasMoved = false;
      lastAction = '';
      expires = 0;
      frame = world.render();
      change('walk', 'F-07');
    },
  };
}
