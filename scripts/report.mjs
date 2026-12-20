// Recompute each summary from an exported set of frame intervals and print
// a Markdown table. Multiple files can cover different machines or presets.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { summarize } from '../src/benchmark.ts';

const files = process.argv.slice(2);
if (!files.length)
  files.push('verification/software-balanced.json', 'verification/software-economy.json');

for (const file of files) {
  const records = JSON.parse(await readFile(file, 'utf8'));
  assert.ok(Array.isArray(records) && records.length, 'Expected a nonempty benchmark export');
  const groups = Map.groupBy(records, (r) =>
    [r.quality, r.buffer.join(' × '), r.renderer, r.refreshHz].join('|'),
  );
  for (const group of groups.values()) {
    const first = group[0];
    console.log('### ' + first.quality + ' · ' + first.buffer.join(' × '));
    console.log(
      '\n' +
        first.renderer +
        ' · ' +
        (first.refreshHz ? first.refreshHz + ' Hz' : 'refresh unknown') +
        '\n',
    );
    console.log(
      '| Run | Frames | Elapsed s | FPS | Gap to 60 | Median ms | p95 ms | Worst ms | >33.3 ms | Calls¹ | Triangles¹ | Dropped s | Arrivals |',
    );
    console.log(
      '| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
    );
    for (const r of group) {
      assert.ok(r.foreground && !r.adaptiveResolution && r.pixelRatio === 1);
      assert.ok(r.warmupSeconds >= 10 && r.overall.elapsedSeconds >= 60);
      assert.deepEqual(r.buffer, r.quality === 'Balanced' ? [1920, 1080] : [1280, 720]);
      assert.ok(r.samples.every((s) => s.ms > 0 && s.calls > 0 && s.triangles > 0));
      for (const [leg, mode] of [
        ['overall', null],
        ['walking', 'walk'],
        ['map', 'map'],
        ['inspection', 'inspect'],
      ]) {
        const measured = summarize(r.samples.filter((s) => !mode || s.mode === mode));
        assert.ok(measured, 'Missing ' + leg + ' samples');
        for (const [key, value] of Object.entries(measured)) {
          assert.ok(Math.abs(value - r[leg][key]) < 1e-6, 'Inconsistent ' + leg + ' ' + key);
        }
      }
      const m = r.overall,
        meanPeak = (mean, peak) => mean.toFixed(0) + ' / ' + peak;
      const columns = [
        r.run,
        m.count,
        m.elapsedSeconds.toFixed(3),
        m.fps.toFixed(2),
        m.gapTo60.toFixed(2),
        m.medianMs.toFixed(1),
        m.p95Ms.toFixed(1),
        m.worstMs.toFixed(1),
        m.over33_3ms,
        meanPeak(m.meanDrawCalls, m.peakDrawCalls),
        meanPeak(m.meanTriangles, m.peakTriangles),
        r.droppedSeconds.toFixed(2),
        r.arrivals,
      ];
      console.log('| ' + columns.join(' | ') + ' |');
    }
    console.log('\n¹ Mean / peak per rendered frame, including reflection draws.\n');
  }
}
