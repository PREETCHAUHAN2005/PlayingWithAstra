const { launch } = require('./browser.cjs'),
  { refs, schedule, env, save } = require('./support.cjs');
(async () => {
  const reports = [];
  for (const resize of [true, false]) {
    const { p, ctx, go, log, browser } = await launch();
    try {
      await p.addInitScript(schedule);
      await go('#test');
      await refs(p, ctx);
      const environment = await env(p);
      const step = async (n) =>
        p.evaluate((n) => {
          for (let i = 0; i < n; i++) frameAt(((qa.world.tick + 1) * 1000) / 60);
        }, n);
      const click = async (selector) => {
        const b = await p.locator(selector).boundingBox();
        await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      };
      await p.evaluate(() => frameAt(0));
      await p.keyboard.down('w');
      await p.keyboard.down('d');
      await step(60);
      await p.keyboard.up('d');
      await step(54);
      await p.keyboard.up('w');
      await p.keyboard.press('e');
      await p.keyboard.press('3');
      await p.evaluate(() => {
        for (let n = 0; n < 50; n++) frameAt(((qa.world.tick + 10) * 1000) / 60);
      });
      await step(8);
      await p.keyboard.press('1');
      await step(35);
      await p.keyboard.press('2');
      await step(8);
      await click('#settings');
      await click('#lock');
      await p.waitForTimeout(150);
      await step(4);
      await p.keyboard.press('3');
      await p.waitForTimeout(90);
      const rows = [];
      for (let i = 0; i < 69; i++) {
        if (i === 25 && resize) {
          await p.setViewportSize({ width: 1024, height: 768 });
          await p.waitForFunction(() => qa.rig.camera.aspect === 1024 / 768, null, { polling: 30 });
        }
        const row = await p.evaluate(() => {
          frameAt(((qa.world.tick + 1) * 1000) / 60);
          const { world: w, rig: r, harbour: h } = qa;
          const point = h.vessel.group.position.clone();
          point.y = 2.95;
          point.project(r.camera);
          const x = (point.x + 1) * innerWidth * 0.5,
            y = (1 - point.y) * innerHeight * 0.5;
          const nav = document.querySelector('nav').getBoundingClientRect();
          const overlay = x >= nav.left && x <= nav.right && y >= nav.top && y <= nav.bottom;
          return {
            tick: w.tick,
            state: w.ferry.state,
            target: r.state.target,
            progress: r.state.progress,
            width: innerWidth,
            height: innerHeight,
            x,
            y,
            behindNav: overlay,
            out: y > innerHeight || y < 0 || x < 0 || x > innerWidth,
          };
        });
        rows.push(row);
        if (row.tick === 703)
          await p.screenshot({ path: 'out/' + (resize ? 'narrow' : 'wide') + '-703.jpg', quality: 86 });
      }
      const peak = rows.reduce((a, b) => (a.y > b.y ? a : b));
      const report = {
        environment,
        log,
        resize,
        peak,
        behindNav: rows.filter((r) => r.behindNav).map((r) => r.tick),
        outside: rows.filter((r) => r.out).map((r) => r.tick),
        settled: rows.at(-1),
        rows,
      };
      console.log(resize, peak, report.behindNav, report.outside, report.settled);
      reports.push(report);
      save('framing', reports);
    } finally {
      await browser.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
