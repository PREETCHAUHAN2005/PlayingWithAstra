// Run the inspection probes in a fresh disposable workspace. The harness
// controls only the local, offline file and never rewrites its runtime.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const probes = [
  'access',
  'framing',
  'camera2',
  'motion',
  'reverse',
  'bells',
  'startup',
  'quiet',
  'wall',
  'schedules',
  'resource',
  'long',
  'native3',
];
const wanted = process.argv.slice(2);
for (const name of wanted) assert.ok(probes.includes(name), 'Unknown probe ' + name);
const exe = [
  process.env.CHROME_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/chromium',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  chromium.executablePath(),
].find((p) => p && existsSync(p));
assert.ok(exe, 'Set CHROME_PATH to a local Chromium-family browser');
mkdirSync('.tmp', { recursive: true });
const cwd = mkdtempSync('.tmp/inspection-');
console.log('Inspection output', cwd);
const out = join(cwd, 'out');
mkdirSync(out);
cpSync('scripts/audit', cwd, { recursive: true });
cpSync('dist/index.html', join(cwd, 'extract/dist/index.html'));
cpSync('src/simulation', join(cwd, 'extract/src/simulation'), { recursive: true });
const sha256 = createHash('sha256').update(readFileSync('dist/index.html')).digest('hex');
const summary = { sha256, checks: {} };
function run(name, ...args) {
  const r = spawnSync(process.execPath, [name + '.cjs', ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 900000,
    env: { ...process.env, CHROME_PATH: exe, QUICK: '' },
  });
  writeFileSync(join(cwd, name + args.join('') + '.log'), (r.stdout ?? '') + (r.stderr ?? ''));
  if (r.status !== 0) throw r.error ?? Error(r.stderr || 'Missing result from ' + name);
}
function read(name) {
  const r = JSON.parse(readFileSync(join(out, name + '.json'), 'utf8'));
  for (const a of Array.isArray(r) ? r : (r.phases ?? r.runs ?? [r])) {
    const log = a.log ?? a;
    assert.deepEqual(log.errors ?? [], []);
    assert.deepEqual(log.requests ?? [], []);
    if (a.environment) assert.equal(a.environment.online, false);
  }
  return r;
}
function camera(a) {
  assert.ok(a.maxInstant.metres < 0.001 && a.maxInstant.degrees < 0.1 && a.maxInstant.vFov < 0.1);
  assert.equal(a.restored.mode, 'walk');
  assert.deepEqual(a.restored.player, a.player ?? a.start.player);
}
function check(name) {
  switch (name) {
    case 'access': {
      const a = read(name);
      for (const key of [
        'afterCall',
        'markerInBlend',
        'markerSettled',
        'subjectInBlend',
        'subjectSettled',
      ]) {
        const f = a[key];
        assert.ok(
          f.visible && f.focusVisible && f.outline !== 'none' && f.element !== 'BODY',
          key + ' lost focus',
        );
      }
      assert.equal(a.subjectSettled.target, 'Signal');
      assert.ok(a.denied.events.some(([type, trusted]) => type === 'pointerlockerror' && trusted));
      assert.notEqual(a.drag.player.yaw, a.denied.player.yaw);
      assert.notEqual(a.keys.player.yaw, a.drag.player.yaw);
      break;
    }
    case 'framing': {
      const runs = read(name);
      assert.equal(runs.length, 2);
      for (const r of runs) {
        assert.equal(r.rows.length, 69);
        assert.deepEqual(r.outside, []);
        assert.deepEqual(r.behindNav, []);
        assert.equal(r.settled.progress, 1);
      }
      break;
    }
    case 'camera2':
      for (const p of read('camera').phases) {
        camera(p);
        assert.equal(p.wrongTargets, 0);
        assert.equal(p.maxPlayerChange, 0);
        assert.equal(p.final.lock, false);
        assert.equal(p.final.mode, 'inspect');
        assert.equal(p.final.progress, 1);
      }
      break;
    case 'motion': {
      const a = read('live-motion');
      camera(a);
      assert.equal(a.wrongTarget, 0);
      assert.equal(a.playerDrift, 0);
      assert.equal(a.hidden, 0);
      for (const s of a.segments.filter(
        (s) => s.after.mode === 'inspect' && s.before.mode === 'walk' && s.before.progress < 1,
      ))
        assert.deepEqual(s.outsideTicks, []);
      break;
    }
    case 'reverse': {
      const a = read(name);
      assert.equal(a.sounds.bells, 1);
      assert.equal(a.events.length, 4);
      assert.equal(a.peaks.length, 7);
      break;
    }
    case 'bells': {
      const a = read(name);
      assert.deepEqual(
        a.cycles.map((c) => c.clear.bells),
        [1, 1, 2],
      );
      assert.deepEqual(
        a.cycles.map((c) => c.at290.attacks - c.approach.attacks),
        [7, 0, 7],
      );
      assert.equal(a.events.length, 12);
      for (let k = 0; k < 12; k += 4) {
        assert.equal(a.events[k + 2].tick - a.events[k + 1].tick, 240);
        assert.ok(a.events[k + 1].tick - a.events[k].tick <= 1800);
      }
      break;
    }
    case 'startup':
      for (const a of read(name)) {
        assert.equal(a.hidden, 0);
        assert.ok(!a.gaps.some((g) => g.elapsed <= a.warm.elapsed && g.gap > 500));
        if (a.hash) assert.equal(a.end.dropped, 0);
      }
      break;
    case 'quiet':
    case 'wall': {
      const a = read(name === 'quiet' ? 'wall-quiet' : 'wall');
      assert.equal(a.hidden, 0);
      assert.deepEqual(a.issues, []);
      assert.equal(a.end.dropped, 0);
      assert.ok(a.maxResidual <= 1);
      assert.equal(a.events.length, 4);
      break;
    }
    case 'schedules': {
      run('compare');
      const a = read(name);
      assert.equal(a.runs.length, 6);
      for (const r of a.runs) {
        assert.equal(r.maxTickError, 0);
        assert.equal(r.seconds.at(-1), 3600);
        assert.ok(Math.max(...Object.values(r.maxima)) < 1e-10);
        assert.deepEqual(
          r.events.map((e) => e.tick),
          [120, 666, 906, 1338],
        );
        for (const k of [
          'hidden',
          'invalid',
          'missedRenders',
          'schedulerAnomalies',
          'dropped',
          'glError',
        ])
          assert.equal(r[k], 0, k);
      }
      for (const c of read('browser-comparisons').comparisons) {
        assert.equal(c.paired.first, null);
        assert.equal(c.across.first, null);
      }
      break;
    }
    case 'resource':
    case 'long': {
      const r = read(name === 'long' ? 'resources-long' : 'resources');
      assert.equal(r.summary.nonFinite + r.summary.contextLost + r.summary.hidden, 0);
      for (const s of r.series) {
        assert.ok(s.sameObjects && s.reduced && s.canvases === 1 && s.contexts === 1);
        assert.equal(s.glError, 0);
        // The page-wide metric can fall when Edge collects a detached listener.
        // Match each monitored target and event type, and forbid overall growth.
        assert.deepEqual(s.targets, r.series[0].targets);
        assert.ok(s.allListeners <= r.series[0].allListeners, 'listener count grew');
      }
      for (const k of ['textures', 'programs', 'cdpAudioNodes']) {
        assert.equal(new Set(r.series.map((s) => s[k])).size, 1, k);
      }
      assert.equal(r.series.at(-2).allListeners, r.series.at(-1).allListeners);
      assert.equal(r.series.at(-2).geometries, r.series.at(-1).geometries);
      break;
    }
    case 'native3': {
      const a = read('recovery');
      assert.equal(a.hidden.visible, 'hidden');
      assert.equal(a.endHidden.visible, 'hidden', 'Tab returned early. Keep the test window in front.');
      assert.equal(a.hidden.online, false);
      assert.equal(a.idle.online, false);
      assert.equal(a.endHidden.tick, a.hidden.tick);
      const back = a.events.findLast((e) => e.type === 'first rAF on return');
      assert.equal(back.tick, a.hidden.tick);
      assert.ok(a.idle.background - a.hidden.background >= 5);
      assert.equal(a.idle.dropped, a.hidden.dropped);
      assert.deepEqual(a.idle.player, a.hidden.player);
      assert.equal(a.idle.partial, 0);
      assert.equal(a.mode, 'map');
      break;
    }
  }
}
for (const name of wanted.length ? wanted : probes) {
  console.log('Running', name);
  try {
    if (name === 'long') run('resource', '--long');
    else run(name);
    check(name);
    summary.checks[name] = 'PASS';
  } catch (e) {
    summary.checks[name] = 'FAIL ' + e.message;
    process.exitCode = 1;
  }
  console.log(name, summary.checks[name]);
  writeFileSync(join(out, 'audit.json'), JSON.stringify(summary, null, 2) + '\n');
}
