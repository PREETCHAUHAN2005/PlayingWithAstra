# Known gaps

## UNVERIFIED — accelerated desktop and integrated graphics

**Impact.** The 60 FPS goal at 1920 × 1080 Balanced remains open. There is also no physical integrated-graphics measurement at 1280 × 720 Economy.

**Reason.** The available Linux worker exposed no GPU device or physical display refresh rate. Chromium reported ANGLE with the SwiftShader software renderer. The [measured runs](VERIFICATION.md) cover timing, export, route behavior and rendering costs on that machine.

**Next check.** On a hardware-accelerated computer with a 60 Hz or faster display and Chrome or Chromium installed, run the following from the extracted folder and keep the window in the foreground. Run Economy on the target laptop too.

```sh
npm ci
npm run build
npm run benchmark:desktop
```

Set `CHROME_PATH` and `DISPLAY_HZ` if needed. Confirm the renderer, actual buffer, foreground flag, pixel ratio, frame intervals and dropped time in `.tmp/benchmarks/`. The equivalent without Node is **Settings → Graphics → Run 3 times → Export JSON**. Run both settings. If an accelerated trial misses the target, capture GPU timings on that device, check wet paving, sea shading, ferry detail and the mirror pass, and reduce their optional detail before changing any service behavior.

## FAIL — 60 FPS on the available software renderer

**Impact.** Motion is visibly uneven on this two-CPU allocation. Frames longer than 0.5 s lose simulation time. A 30-second simulation deadline can therefore take longer in real time.

**Reason.** SwiftShader rasterizes the entire harbour and its offscreen mirror in software. Reducing reflected geometry and chart shading lowered the work, but the measured software runs remain below 60 FPS. See [verification](VERIFICATION.md) for the exact gaps.

**Next fix.** Use hardware acceleration and select Economy for constrained devices. If CPU-only playback is required, prototype a separate low-resolution preset with a baked sky reflection and simpler wet paving. Repeat `npm run benchmark`, compare frame intervals and recheck both ferry calls and visual legibility.

## UNVERIFIED — listening on physical speakers or headphones

**Impact.** Signal energy, muting, pitch, panning, shelter filtering and bell counts were verified in Web Audio. Perceived mix balance and the absence of audible clicks on real playback equipment still need a listener.

**Reason.** The cloud runner has no monitored physical audio output. [Analyser readings](verification/audio.json) document the automated checks.

**Next check.** Run `npm run test:audio` after `npm ci`, then open `dist/index.html` on a machine with audio. Press **M**, walk from the quay under the awning, turn toward and away from F-07, and call twice. Listen for one bell per enabled arrival. Mute through another arrival, unmute, and check for silence from the old bell. Sweep volume slowly and listen for clicks.
