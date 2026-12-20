# Verification record

The delivered application was built with Node.js 24.22.3 and npm 11.19.1 on Linux x86-64. The browser was Chromium 158.0.8127.0 with WebGL2 via ANGLE and SwiftShader. The worker exposed an AMD EPYC 9V74 CPU with a quota of two CPU cores, no DRI or NVIDIA GPU device and no measured refresh rate.

**PASS** means the stated check ran and met its criterion. **FAIL** identifies a missed threshold on the named configuration. **UNVERIFIED** means the required hardware or observer was unavailable. See [MISSING.md](MISSING.md) for impact and follow-up.

## Build and simulation

- **PASS** — `npm run build`, `npm run format:check` and `npm test`. Strict TypeScript and 19 automated tests passed. The dependency audit reported zero known vulnerabilities at release time. The development server returned identical HTML at both supported routes and 404 for a lockfile request.
- **PASS** — [replay](verification/simulation.json) with seed 731. The camera-independent run and the run with 100 requests, including 99 mid-blend interrupts, shared 3,600 world ticks. Maximum differences were zero for position, speed, heading, dock state, event ID, last event, sweep phase and gust. Numeric tolerance was 10⁻⁹. Event IDs 1–8 cover two full services. Every one of 3,601 matching foreground timestamps had a tick difference of zero.
- **PASS** — synthetic 30, 60 and 144 Hz schedules each produced 3,600 ticks over 60 seconds with zero dropped time. The 60 Hz simulation runs at most 30 fixed steps per foreground frame. A long frame records the excess, and a separate background counter records hidden time. The synthetic schedules test timing correctness only.
- **PASS** — [camera continuity](tests/acceptance.test.ts). At the instant of a normal retarget, maxima were 0 m, 0.00000871° rotation and 0° field-of-view change, inside the 1 mm and 0.1° limits. The next three rendered frames had maximum individual changes of 0.06845 m, 0.22073° and 0.01379°. The final destination was Inspect at 100% blend progress. Live target centring, finite transforms and exact return to the saved player pose passed.
- **PASS** — 9,148 sampled flights from 2,287 walkable grid positions passed checks against the sloping canopy and shop volumes. A 9,000-tick tracking sweep kept the camera at least 4.60 m from the tower centre. These tests sample paths and conservative volumes. They cannot prove clearance for every possible manual orbit.
- **PASS** — [berth sweep](tests/replay.ts) at 0.2 m spacing. All 664 accepted calls returned to the circuit. The longest approach took 1,569 ticks or 26.15 simulation seconds. Minimum sampled hull and fender clearance was 0.1576 m. Largest per-tick steps were 0.1091 m in position and 0.04224 m/s in speed. Each docked interval lasted 240 ticks or four seconds.

The playable checkpoint was saved as `dc6e46c`, followed by the environment build in `8f83f7e` and resource reductions in `7a40c39`. The final camera and simulation changes are in `d1c4740`. Run `npm run results` to reproduce the numerical replay and sweep.

## Offline controls and audio

[Browser assertions](verification/browser.json) and [interaction checks](verification/interactions.json) used the actual bundled page opened by file URL with an offline browser context. These tests control animation timestamps through the browser harness. They do not measure FPS.

- **PASS** — 1366 × 768 startup, default hidden diagnostics, input and movement, on-screen and keyboard calls, immediate Called feedback, duplicate requests, map panning and zoom, three selectable markers, mid-flight retarget, inspection, saved walk location, help and reduced motion.
- **PASS** — two calls at ticks 116 and 1341 reached the berth at ticks 664 and 2643. Both arrivals stopped the ferry, produced one bell each and left weather and sweep motion active. Departure and return to cruising allowed the next request. Muting and unmuting did not replay the previous event.
- **PASS** — 100 further view changes. The five samples at requests 20 through 100 had 57 geometries, 12 textures, 26 shader programs and 43 audio nodes. Counts test steady resource ownership, without claiming a full heap leak audit. No page, console or WebGL errors and no HTTP requests were recorded.
- **PASS** — injected pointer-lock denial, drag look, lost focus with a held key, resize with selection retained and a simulated 120-second hidden tab interval. No hidden ticks were replayed on return. The browser also exercised Economy sizing, benchmark start and manual cancellation.
- **PASS** — the keyboard-only route reached the covered fish market, Market Lane and the quay. Screen taps hit the actual hull, signal, lantern and out-of-reach switch. At 390 × 844 Chromium emulated touch input, including simultaneous pad buttons, a call, marker selection and pinch zoom. With AudioContext deliberately unavailable the trip still worked.
- **PASS** — [signal measurement](verification/audio.json) with a real Web Audio analyser at the master gain. One context and 43 synthesis nodes persisted. The 392 Hz band rose from -64.7 dB to -38.6 dB and decayed to -62.9 dB. Mute and zero volume measured zero RMS. Shelter moved the rain low-pass from about 8400 to 1303 Hz. Motor pitch and stereo pan responded to scene changes. Repeated or silent arrival IDs did not synthesize extra bells.
- **UNVERIFIED** — listening on physical speakers or headphones. The signal checks are automated. The small-screen tests use touch emulation.

Reproduce after building with `npm run test:offline`. The measurement tools, raw evidence and screenshots are separate from the playable HTML.

## Visual inspection

**PASS** — inspected captures from the WebGL build. The two most distracting early problems were corrected.

1. The striped awning and signal fell outside the opening frame and a post obscured the pier sign. The opening heading, market edge, light positions and sign placement were adjusted to give F-07 a clear silhouette and keep the destination visible. See [opening](verification/opening.jpg) and [quay](verification/quay.jpg).
2. The chart crowded the signal, call box and boat markers and cut off the lighthouse label. The revised chart uses a wider harbour view, separate label offsets and contour shading. See [live chart](verification/chart.jpg) and [portrait opening](verification/touch.jpg).

The camera sweep also exposed an awning crossing at a shop corner and a pass through the lighthouse on the far straight. The camera now exits past an exterior face before rising and shortens the orbit arm near the tower. Regression coverage is in [the camera and replay tests](tests/acceptance.test.ts).

[Under the awning](verification/market.jpg) · [Market Lane](verification/lane.jpg) · [During a blend](verification/mid-blend.jpg) · [Moving F-07](verification/inspection.jpg) · [At the berth](verification/docked.jpg)

## Frame measurements

**PASS** — six complete browser runs and both JSON downloads. [Balanced raw intervals](verification/software-balanced.json) and [Economy raw intervals](verification/software-economy.json) include the route legs, buffer dimensions, browser, renderer, event counts and timing data. `npm run report` recalculates each summary from the raw samples.

**FAIL** — the software renderer missed 60 FPS in every trial. **UNVERIFIED** — hardware-accelerated desktop performance at 60 Hz or faster and performance on an integrated-graphics laptop. The recorded rates apply only to the software renderer on the cloud worker.

The benchmark ran in an active, non-hidden headless tab using real animation-frame timestamps. No artificial clock, adaptive resolution or audio was active. Pixel ratio was 1. After at least 10 s of warm-up each trial recorded at least 60 s, with the walk and call, chart pan and zoom, and moving inspection starting at 0, 20 and 40 s. Camera blends are included. Samples span complete frame intervals, so a slow boundary frame can move a leg slightly over or under 20 s.

Effective FPS is the number of intervals divided by the sum of their durations in seconds. The gap is 60 minus measured FPS. The median averages the central pair for an even count. p95 uses nearest rank. The overrun column counts intervals strictly above 33.3 ms. Dropped time covers simulation catch-up limits during warm-up and recording.

### Balanced · 1920 × 1080

ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) · refresh unknown

| Run | Frames | Elapsed s | FPS | Gap to 60 | Median ms | p95 ms | Worst ms | >33.3 ms | Calls¹ | Triangles¹ | Dropped s | Arrivals |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 83 | 60.648 | 1.37 | 58.63 | 699.9 | 1083.2 | 1233.4 | 83 | 60 / 83 | 149761 / 204272 | 24.07 | 1 |
| 2 | 82 | 60.898 | 1.35 | 58.65 | 708.3 | 1083.3 | 1233.4 | 82 | 60 / 82 | 149364 / 204270 | 23.95 | 1 |
| 3 | 84 | 60.714 | 1.38 | 58.62 | 700.0 | 1083.3 | 1116.7 | 84 | 60 / 82 | 149018 / 204270 | 22.57 | 1 |

¹ Mean / peak per rendered frame, including reflection draws.

### Economy · 1280 × 720

ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) · refresh unknown

| Run | Frames | Elapsed s | FPS | Gap to 60 | Median ms | p95 ms | Worst ms | >33.3 ms | Calls¹ | Triangles¹ | Dropped s | Arrivals |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 187 | 60.198 | 3.11 | 56.89 | 300.0 | 516.6 | 566.7 | 187 | 56 / 86 | 137239 / 204282 | 0.77 | 1 |
| 2 | 189 | 60.148 | 3.14 | 56.86 | 283.4 | 500.0 | 566.7 | 189 | 56 / 86 | 136947 / 204282 | 0.40 | 1 |
| 3 | 186 | 60.381 | 3.08 | 56.92 | 300.0 | 500.0 | 583.3 | 186 | 56 / 86 | 137536 / 204282 | 0.33 | 1 |

¹ Mean / peak per rendered frame, including reflection draws.

**PASS** — timing regression on the available worker. The [initial software trials](verification/initial-timings.json) used a 12-tick catch-up cap. Each Balanced run accepted a call but lost over 50 s and ended before docking. Raising the bound to 30 ticks let all release trials reach the berth. The update also bypasses specular shading, reflection work and invisible rain on the settled chart. The timing change preserves a single 60 Hz timeline and leaves the background rebase in place.

## Rendering cost

**PASS** — isolated the opening pose with six warm-up frames and seven interleaved samples per condition. Each sample redraws the same state, omits one group and waits for a single-pixel WebGL readback. The difference in median CPU wall time includes synchronization. Costs can overlap, and a negative difference indicates a noisy sample. These timings cannot be converted into desktop FPS.

At 960 × 540, [before](verification/profile-before.json) and [after](verification/profile-after.json) reducing reflected geometry and detail, the opening changed from 86 calls and 560,814 triangles to 71 calls and 197,988 triangles. Median synchronized wall time went from 384.1 to 309.8 ms. Reflections omit individual fish, tiles and rear buildings, and distant detail uses layers. Economy also reduces rain, mirror resolution and paving shader work. [Final comparison](verification/profile-final.json).

| Buffer and quality | Full median | Largest observed difference | Second | Third |
| --- | ---: | --- | --- | --- |
| [960 × 540 Balanced](verification/profile-final.json) | 320.7 ms | paving 122.5 ms | sea 82.5 ms | pier 45.0 ms |
| [1920 × 1080 Balanced](verification/profile-balanced.json) | 1060.7 ms | paving 452.7 ms | sea 224.4 ms | ferry 129.6 ms |
| [1280 × 720 Economy](verification/profile-economy.json) | 568.2 ms | paving 245.9 ms | sea 149.2 ms | market 138.9 ms |

Run `npm run profile` at the comparison resolution or `npm run profile -- --balanced` and `npm run profile -- --economy` for the two target sizes. The [hardware procedure](MISSING.md) uses normal foreground frame intervals.

## Packaging

**PASS** — `npm run package` rebuilt the checked HTML, ran the tests and enforced a decimal ceiling of 10,000,000 bytes. [Boundary tests](tests/archive.test.mjs) cover exactly the limit and a one-byte excess. An isolated copy with 10 MB of incompressible padding failed the full packaging command with exit code 1 and produced no archive. The allowlist excludes dependency trees, archives and caches. The runtime has no external file dependencies.

**PASS** — `npm run verify:zip` checked each archived file and opened a fresh extraction in an offline browser without the test fragment or a substituted clock. The smoke test exercised a normal startup, chart selection, signal inspection and return to Walk. An independent extraction with a clean, locked dependency installation reproduced the same HTML and archive bytes. The final byte count, central-directory sizes, SHA-256, embedded script costs and smoke results are reported outside the ZIP in `.tmp/release.json`.
