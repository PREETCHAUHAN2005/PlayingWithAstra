const { launch } = require('./browser.cjs'),
  { save, env } = require('./support.cjs');
(async () => {
  const runs = [];
  for (const hash of ['', '#test', '#test']) {
    const { p, browser, go, ctx, log } = await launch({ width: 1024, height: 768 });
    try {
      await p.addInitScript(() => {
        window.startup = { first: [], gaps: [], hidden: 0, n: 0 };
        addEventListener(
          'DOMContentLoaded',
          () => {
            let first, previous, warmStart;
            const r = startup;
            const observe = (ms) => {
              if (!first) first = ms;
              const elapsed = ms - first;
              const s = window.ferryTest?.snapshot(),
                gap = previous ? ms - previous : 0;
              previous = ms;
              const sample = {
                elapsed,
                gap,
                tick: s?.tick,
                dropped: s?.dropped,
                calls: s?.calls,
                mode: s?.mode,
                geometries: s?.memory.geometries,
                textures: s?.memory.textures,
                programs: s?.programs,
              };
              if (r.n < 8) r.first.push(sample);
              if (gap >= 100) r.gaps.push(sample);
              if (document.hidden) r.hidden++;
              r.n++;
              r.end = sample;
              if (!r.warm && elapsed >= 4000) r.warm = { ...sample, n: r.n };
              if (!r.warm || elapsed - r.warm.elapsed < 60000) requestAnimationFrame(observe);
            };
            requestAnimationFrame(observe);
          },
          { once: true },
        );
      });
      await go(hash);
      await p.waitForFunction(() => !!startup.warm, undefined, { timeout: 45000 });
      const environment = await env(p);
      if (runs.length === 2) {
        for (let i = 0; i < 50; i++) {
          await p.keyboard.press(['1', '3', '2'][i % 3]);
          await p.waitForTimeout(143);
        }
        await p.waitForFunction(() => startup.end.elapsed - startup.warm.elapsed >= 60000, undefined, {
          timeout: 85000,
        });
      }
      const observation = await p.evaluate(() => startup);
      const record = {
        hash,
        environment,
        log,
        additionalChanges: runs.length === 2 ? 50 : 0,
        ...observation,
      };
      console.log(hash, record.n, record.first.slice(0, 2), record.warm, record.end, record.gaps);
      runs.push(record);
      save('startup', runs);
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
