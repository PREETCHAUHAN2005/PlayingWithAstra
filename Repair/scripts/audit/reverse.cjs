const { launch } = require('./browser.cjs'),
  { schedule, refs, save, env } = require('./support.cjs');
(async () => {
  const { p, browser, ctx, go, log } = await launch({ width: 960, height: 540 });
  try {
    await p.addInitScript(schedule);
    await go('#test');
    await refs(p, ctx);
    const environment = await env(p);
    await p.evaluate(() => frameAt(0));
    await p.keyboard.press('m');
    await p.waitForFunction(() => ferryTest.snapshot().sounds.state === 'running', null, {
      polling: 50,
    });
    await p.keyboard.down('w');
    await p.keyboard.down('d');
    await p.evaluate(() => {
      for (let i = 1; i <= 6; i++) frameAt((i * 1000) / 6);
    });
    await p.keyboard.up('d');
    await p.evaluate(() => {
      for (let i = 7; i <= 12; i++) frameAt((i * 1000) / 6);
    });
    await p.keyboard.up('w');
    const trial = await p.evaluate(async () => {
      const w = qa.world,
        b = document.querySelector('#action'),
        g = qa.sound.graph,
        inputs = [],
        events = [],
        peaks = [];
      const note = AudioParam.prototype.exponentialRampToValueAtTime;
      AudioParam.prototype.exponentialRampToValueAtTime = function (level, t) {
        if (level > 0.001 && g.partials.some((p) => p.envelope.gain === this))
          peaks.push({ time: t, tick: w.tick, event: w.ferry.eventId });
        return note.apply(this, arguments);
      };
      const sample = (event) =>
        inputs.push({
          event,
          tick: w.tick,
          id: w.ferry.eventId,
          state: w.ferry.state,
          hidden: b.hidden,
        });
      const key = (type, repeat = false) =>
        window.dispatchEvent(new KeyboardEvent(type, { key: 'e', code: 'KeyE', bubbles: true, repeat }));
      sample('start');
      key('keydown');
      sample('E');
      b.click();
      sample('programmatic button click');
      let repeats = 0;
      for (let i = 0; i < 400; i++) {
        if (w.ferry.eventId > events.length) events.push({ ...w.ferry.lastEvent });
        if (events.length === 4) break;
        if (w.tick > 120 && w.tick < 240) {
          key('keydown', true);
          repeats++;
        }
        if (w.tick === 240) {
          key('keyup');
          sample('released E');
        }
        frameAt(((w.tick + (w.tick < 240 ? 3 : 6)) * 1000) / 60);
      }
      return { inputs, repeats, events, peaks, sounds: ferryTest.snapshot().sounds };
    });
    console.log(trial);
    save('reverse', { log, environment, ...trial });
  } finally {
    await browser.close();
  }
})();
