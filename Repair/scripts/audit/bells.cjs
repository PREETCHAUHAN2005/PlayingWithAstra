const fs = require('node:fs'),
  assert = require('node:assert/strict'),
  { launch } = require('./browser.cjs'),
  { save, refs, env } = require('./support.cjs');
(async () => {
  const { p, ctx, browser, log, go } = await launch({ width: 1024, height: 768 });
  const result = { log, cycles: [] };
  try {
    await go('#test');
    await refs(p, ctx);
    result.environment = await env(p);
    const wait = (n) => p.waitForTimeout(n),
      snap = () => p.evaluate(() => ferryTest.snapshot());
    await p.locator('#sound').click();
    await p.waitForFunction(() => ferryTest.snapshot().sounds.state === 'running');
    result.setup = await p.evaluate(async () => {
      const g = qa.sound.graph,
        c = g.context;
      const tap = c.createAnalyser();
      tap.fftSize = 4096;
      tap.smoothingTimeConstant = 0;
      g.master.connect(tap);
      const attacks = [],
        inputs = [],
        events = [];
      let seen = 0;
      const original = AudioParam.prototype.exponentialRampToValueAtTime;
      AudioParam.prototype.exponentialRampToValueAtTime = function (value, t) {
        const n = g.partials.findIndex((p) => p.envelope.gain === this);
        if (n >= 0 && value > 0.0001)
          attacks.push({ partial: n, at: t, tick: qa.world.tick, event: qa.world.ferry.eventId });
        return original.apply(this, arguments);
      };
      function observe(e) {
        if (e.code === 'KeyE' || (e.type === 'click' && e.target.closest?.('#action,#sound')))
          inputs.push({
            ms: performance.now(),
            type: e.type,
            key: e.code || e.target.closest('button').id,
            repeat: e.repeat,
            trusted: e.isTrusted,
            tick: qa.world.tick,
            eventIdBefore: qa.world.ferry.eventId,
            service: qa.world.ferry.state,
          });
      }
      for (const name of ['keyup', 'keydown', 'click']) window.addEventListener(name, observe, true);
      function follow() {
        const s = ferryTest.snapshot();
        if (s.eventId !== seen) {
          seen = s.eventId;
          events.push({
            ...s.lastEvent,
            readAt: s.tick,
            atAudioTime: c.currentTime,
            sounds: s.sounds,
            ship: s.ship,
          });
        }
        requestAnimationFrame(follow);
      }
      requestAnimationFrame(follow);
      function measure() {
        const data = new Float32Array(tap.frequencyBinCount);
        tap.getFloatFrequencyData(data);
        const rms = new Float32Array(tap.fftSize);
        tap.getFloatTimeDomainData(rms);
        const peak = (hz) => {
          const ix = Math.round((hz * tap.fftSize) / c.sampleRate);
          const db = Math.max(...data.slice(ix - 1, ix + 2));
          return Number.isFinite(db) ? db : null;
        };
        return {
          tick: qa.world.tick,
          service: qa.world.ferry.state,
          contextTime: c.currentTime,
          bells: qa.sound.bells,
          attacks: attacks.length,
          rms: Math.sqrt(rms.reduce((v, x) => v + x * x, 0) / rms.length),
          db392: peak(392),
          db784: peak(784),
          db932: peak(932),
          maxPartialGain: Math.max(...g.partials.map((v) => v.envelope.gain.value)),
        };
      }
      window.obs = { attacks, inputs, events, measure };
      const dest = c.createMediaStreamDestination();
      g.master.connect(dest);
      const record = new MediaRecorder(dest.stream, {
        mimeType: 'audio/webm;codecs=opus',
        audioBitsPerSecond: 64000,
      });
      const pieces = [];
      record.ondataavailable = (e) => pieces.push(e.data);
      obs.record = () => {
        pieces.length = 0;
        record.start();
      };
      obs.stop = () =>
        new Promise((resolve) => {
          record.onstop = () => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.readAsDataURL(new Blob(pieces));
          };
          record.stop();
        });
      return { sampleRate: c.sampleRate, appNodes: qa.sound.nodeCount, fft: tap.fftSize };
    });
    const read = () => p.evaluate(() => obs.measure()),
      dump = async () => {
        Object.assign(
          result,
          await p.evaluate(() => ({ attacks: obs.attacks, inputs: obs.inputs, events: obs.events })),
        );
        save('bells', result);
      };
    const waitState = (s) =>
      p.waitForFunction((state) => qa.world.ferry.state === state, s, { timeout: 50000 });
    await p.keyboard.down('w');
    await p.keyboard.down('d');
    await wait(1000);
    await p.keyboard.up('d');
    await wait(650);
    await p.keyboard.up('w');
    await p.locator('#action').waitFor({ state: 'visible', timeout: 3000 });
    result.reach = await snap();
    for (let i = 1; i <= 3; i++) {
      const c = { cycle: i };
      result.cycles.push(c);
      if (i === 2) await p.keyboard.press('m');
      c.before = await read();
      if (i === 1) {
        const box = await p.locator('#action').boundingBox();
        await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await p.mouse.down();
        const started = Date.now();
        await Promise.all([p.mouse.up(), p.keyboard.down('e')]);
        while (Date.now() - started < 1960) {
          await wait(45);
          await p.keyboard.down('e');
        }
        await wait(Math.max(0, 2000 - (Date.now() - started)));
        await p.keyboard.up('e');
      } else await p.keyboard.press('e');
      c.afterRequest = await read();
      await dump();
      console.log(i, 'called', c.afterRequest.tick);
      await p.waitForFunction(
        () =>
          qa.world.ferry.pose.x > 7.24 &&
          qa.world.ferry.pose.x < 7.6 &&
          qa.world.ferry.pose.z > -7.3 &&
          qa.world.ferry.state === 'Called',
        null,
        { timeout: 50000 },
      );
      c.approach = await read();
      await p.evaluate(() => obs.record());
      await waitState('Docked');
      c.dock = await read();
      await wait(130);
      c.at130 = await read();
      if (i === 2) await p.keyboard.press('m');
      await wait(160);
      c.at290 = await read();
      await wait(640);
      c.at930 = await read();
      await wait(1250);
      c.at2180 = await read();
      const clip = await p.evaluate(() => obs.stop());
      fs.writeFileSync('out/cycle-' + i + '.webm', Buffer.from(clip, 'base64'));
      await waitState('Departing');
      c.departure = await read();
      await dump();
      await waitState('Cruising');
      c.clear = await read();
      await wait(100);
      await dump();
      console.log('clear', i, c.clear.tick, c.clear.bells, c.at290.db392);
    }
    result.final = await snap();
    await dump();
  } catch (e) {
    console.error(e);
    console.log(await p.locator('body').innerText());
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
