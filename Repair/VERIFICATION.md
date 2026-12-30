# The Last Ferry · Repair verification

The original candidate is the 2,215,657-byte ZIP with SHA-256 `ec5c2862b5a28b0265adccff04343456441ef1031210a1449cde6ff6bf5454b5`. Its distribution and audit remain in the parent project. This folder is independently playable and rebuildable. The tested repair HTML has SHA-256 `4cd7001fd8fccb05a50d752b9b7ed967e4fdd2fbad6d287719d674c6cffbb319`.

## Findings and changes

| Check | First candidate, reproduced | Repair |
| --- | --- | --- |
| Offline file | PASS · WebGL2 opened | PASS · Inline runtime, no HTTP requests |
| Cold animation | FAIL · 2,164.5 ms interval, 1.65 s dropped | PASS in dedicated runs · 183.3 / 216.4 / 283.0 ms maximum intervals. Zero drop in both instrumented runs |
| Keyboard focus | FAIL · Three actions left focus on BODY | PASS · The canvas keeps a visible outline after calling, opening the selected marker and cycling the subject |
| Interrupted Inspect | FAIL · Aim outside for 12 frames at 1366 and 7 after resize | PASS · Zero outside or behind navigation in 69 frames per width |
| Walk perspective | Eye level only | PASS · V and the top-right button toggle first and third person |
| 1080p Balanced | 54.54 FPS | FAIL · 55.94 FPS across three runs, 4.06 short |
| 720p Economy | 59.29 FPS | 59.84 FPS across three runs, 0.16 short |

**Boot.** The long interval occurred before a mode command. The first callback had started the clock before issuing the first draw. In one trace it entered with a 947.1 ms timestamp and the observer on the same frame ran at 3,101.4 ms. The 30-tick limit explained the missing time. It did not cause the delay. Precompiling and drawing the starting pose during initialization helped, but a pending browser frame could still predate initialization. The scheduler now attaches at DOM readiness. The game also crops unused sign-atlas rows before uploading, retaining the drawn texels. No change was made to the tick limit, hidden-time accounting or frame sampling. The data does not isolate a single driver call as the cause.

Dedicated first paints were 3,588 / 3,496 / 3,424 ms before and 1,648 / 1,524 / 2,024 ms after. Each set used three new Edge processes at 1024 × 768, offline. The first used the ordinary URL, the next two exposed tick counters and the last also instrumented WebGL calls. A plain page cannot report dropped ticks. [Before](verification/before/cold.json) · [After](verification/after/cold.json)

**Focus.** The temporary control or its parent was hidden while it owned focus. The shared visibility helper now focuses the canvas first. Keyboard Enter, real pointer-lock denial, drag fallback and arrow input were tested. [Before](verification/before/access.json) · [After](verification/after/access.json)

**Camera.** The stored lens and pose were continuous in the first build. Its rotation aimed toward the endpoint while the camera followed a raised path, leaving water at the centre. The new controller acquires the live bearing from the current point on the arc. Walk 60 ticks with W+D, 54 with W, call at 114, inspect, change to Map at 622, Walk at 657 and Inspect at 669. Resize after 694 or keep 1366 × 768. Maximum y changed from 800.17 / 777.19 to 610.70 / 610.70 px. [Before](verification/before/framing.json) · [After](verification/after/framing.json) · [Controlled interruption](verification/after/camera.json) · [Live inputs](verification/after/live-motion.json)

**Walk.** FPP keeps the original lens and eye height. TPP follows an articulated walker with a raincoat, cap, boots and pack. Stride follows actual travel, including sliding and stopping at walls. The shoulder camera tests the path behind the same player, retracts around obstacles and eases back out. Reduced motion cuts between views. A new test samples shop and canopy clearance at different positions and headings. [Standing](verification/after/third-person.jpg) · [Walking](verification/after/stride.jpg) · [In reach](verification/after/switch.jpg) · [Touch](verification/after/phone.jpg) · [Test log](verification/after/perspective.json)

## What a new player sees

[Open the offline before/after slider](verification/compare.html). All images are renders of the actual game. The paired captures use the same seed, control sequence, viewport and tick. These are visual observations, not a user study.

| Moment | First read and next action | Matching frames |
| --- | --- | --- |
| Street, tick 0 | The bright cabin is the first landmark. The gold bell and Pier 03 sign on the right now have a direct instruction to walk toward them. The position and silhouette of F-07 remain familiar. | [Before](verification/before/street.jpg) · [After](verification/after/street.jpg) |
| Map, tick 365 | The striped roof and overlapping pins competed with the boat. Dimming the chart-only fabric, raising the boat pin and spacing the leaders now make F-07 and the player dot distinct. The approach hint points to F-07 and the signal identifies Pier 03. A compact layout keeps the marker on the phone. | [Before](verification/before/approach.jpg) · [After](verification/after/approach.jpg) |
| Close-up, tick 659 | The cream wheelhouse leads to the illuminated signal at left. Overlapping wheelhouse panels had a flickering dark edge. Separate courses, bronze trim, vents, ribs, a hatch and hull-local weathering give the ferry depth. Darker water and softer highlights separate the wake and waterline. Wait for the signal to turn green. | [Before](verification/before/berth.jpg) · [After](verification/after/berth.jpg) |
| Interrupted descent, tick 703 | The original showed open water and a sliver of deck under the controls. The boat and green light now share the centre of the shot. | [Wide before](verification/before/wide-703.jpg) · [Wide after](verification/after/wide-703.jpg) · [Resized before](verification/before/narrow-703.jpg) · [Resized after](verification/after/narrow-703.jpg) |

Motion review followed the [chart](verification/after/chart.jpg), [descent](verification/after/descent.jpg), [inbound wake](verification/after/inbound.jpg), [slowing ferry](verification/after/close.jpg) and [green arrival](verification/after/arrival.jpg). The two largest readability changes are the interrupted descent and the chart around the berth. The light changes and the wake settles while ambient motion continues. [Before frame log](verification/before/frames.json) · [After frame log](verification/after/frames.json)

## Hardware measurements

Windows, Edge 159.0.4402.78, Intel UHD Graphics via ANGLE D3D11, driver 31.0.101.4502, 60 Hz panel at 1366 × 768. The drawing buffers were fixed to the listed dimensions at pixel ratio 1, independently of panel size. No adaptive scaling. These are foreground headed browser measurements. One baseline and three complete repair trials per preset. The first Economy attempt after Balanced lost visibility and was discarded. Every retained trial warmed up for at least 10 seconds, then walked and called for 20 seconds, panned the chart for 20 and inspected the moving ferry for 20. Each logged one arrival and zero discarded simulation seconds.

FPS equals recorded rendered intervals divided by their elapsed seconds. Calls and triangles show mean / peak, including the mirror pass. Negative gaps indicate a measured rate slightly above 60. The count above 33.3 uses unrounded intervals.

| Preset and trial | Frames | Seconds | FPS | Gap | Median ms | p95 ms | Worst ms | >33.3 ms | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Balanced original | 3273 | 60.008 | 54.54 | 5.46 | 16.7 | 33.2 | 50.2 | 132 | 56 / 86 | 139740 / 204282 |
| 1920 × 1080 · 1 | 3359 | 60.008 | 55.98 | 4.02 | 16.7 | 33.1 | 66.4 | 91 | 50 / 76 | 113404 / 159886 |
| 1920 × 1080 · 2 | 3366 | 60.008 | 56.09 | 3.91 | 16.7 | 33.1 | 50.3 | 113 | 50 / 76 | 113430 / 159886 |
| 1920 × 1080 · 3 | 3346 | 60.008 | 55.76 | 4.24 | 16.7 | 33.2 | 50.4 | 111 | 50 / 76 | 113040 / 159886 |
| Economy original | 3560 | 60.041 | 59.29 | 0.71 | 16.7 | 17.0 | 166.6 | 15 | 56 / 86 | 141633 / 204282 |
| 1280 × 720 · 1 | 3604 | 60.008 | 60.06 | −0.06 | 16.7 | 16.8 | 17.6 | 0 | 51 / 76 | 115029 / 159886 |
| 1280 × 720 · 2 | 3602 | 60.008 | 60.03 | −0.03 | 16.6 | 16.8 | 33.3 | 1 | 51 / 76 | 115045 / 159886 |
| 1280 × 720 · 3 | 3566 | 60.008 | 59.43 | 0.57 | 16.7 | 16.8 | 216.5 | 12 | 51 / 76 | 114700 / 159886 |

[Original Balanced](verification/before/desktop-balanced.json) · [Original Economy](verification/before/desktop-economy.json) · [Repair Balanced](verification/desktop-balanced.json) · [Repair Economy](verification/desktop-economy.json). Run `npm run report` to recompute the repair summaries from raw intervals.

### Cost isolation

The diagnostic fragment disables a single draw group at a time, interleaves the order and restores all groups. At the original 1080p opening, the seven-sample median with synchronous readback was 17.5 ms. Removing the pier saved 2.2 ms, paving 1.9 and reflections 1.8. The repaired full opening measured 14.6 ms with 63 draws and 157,046 triangles, down from 71 and 197,988. [Opening baseline](verification/before/before-profile.json) · [Opening repair](verification/after/profile.json)

The second diagnostic freezes six poses on the same route for nine interleaved samples per condition. At 20.4 s omitting stalls saved 5.7 ms and omitting the village saved 4.6 ms. At 54.2 s omitting the shore saved 3.6 ms. The corresponding full draws fell from 23.8 to 17.7 ms and 17.9 to 15.0 ms. These timings include CPU submission and readback. Costs overlap, some deltas are negative from noise and these samples cannot establish desktop FPS. [Route baseline](verification/before/costs.json) · [Route repair](verification/after/costs.json)

Kept tighter static batch culling, distance limits on fine detail, simpler reflected pier geometry, a bounded wake calculation and tinted controls in place of backdrop filtering. The mirror, wet paving, rain, camera transitions and service remain enabled. The full Balanced route submitted about 19% fewer triangles on average. The single baseline limits precision on the small FPS improvement.

## Repeating the tests

The original archive and prior inspection remain unchanged. The repair was tested from a new extraction. The release adds the measured evidence, documentation and changes to the offline test harness. The game HTML matches the SHA-256 above throughout. The Node suite passed 23/23, including the original 19 checks. The archived [browser](verification/browser.json), [interaction](verification/interactions.json), [audio](verification/audio.json) and [perspective](verification/after/perspective.json) results came from the extraction. Reproduce with `npm ci`, `npm test`, `npm run test:offline`, `npm run test:perspective`, `npm run test:cold` and `npm run test:audit`. See the [README](README.md) for browser requirements.

**PASS · Shared time.** The repair confirms the audit’s distinction between a startup stall and a change of view. Switching views caused no drift on identical foreground schedules. On [seed 731](verification/simulation.json), the maximum difference for each of position, velocity, heading, dock state, events, IDs, light phase and gust was zero across 3,600 matching ticks, tolerance 10⁻⁹. All 3,601 foreground timestamps matched to zero ticks. Of 100 view requests, 99 interrupted another move. Instantaneous differences peaked at 0 m, 0.00000966° rotation and 0° field of view. The largest per-frame changes across the next three frames were 0.06844 m, 0.66086° and 0.01379°. Inspect settled last as requested. The sweep of 9,148 paths from 2,287 locations found zero building crossings.

**PASS · Independent replay.** [Six browser runs](verification/after/schedules.json) used seed 9143, with a quiet and a cycling camera at each of 30, 60 and 144 Hz. The runs sampled 28,086 frames, with 182 requests per cycling run. All ended at 3,600 ticks and fired events at 120, 666, 906 and 1,338. [Comparisons](verification/after/browser-comparisons.json) found no divergence, either within a pair or against the 60 Hz reference. These controlled timestamps test correctness only.

**PASS · Interactions and sound.** All 664 service start positions completed a round trip. Maximum time from call to arrival was 1,569 ticks (26.15 s), minimum hull clearance 0.158 m. Each of [three live calls](verification/after/bells.json) held for 240 ticks. With the middle arrival muted, the bell count advanced by 1, 0 and 1 and the seven envelope attacks occurred only on audible arrivals. The [reversed input order](verification/after/reverse.json) had a single bell and four service events. The 48 kHz master analyser measured 0.04390 RMS during the bell and zero at mute and zero volume. The low-pass cutoff changed from 8,135 Hz outside to 1,303 Hz under the roof. Physical listening and phone checks remain in [MISSING.md](MISSING.md).

**PASS · Startup and live camera.** The [three startup probes](verification/after/startup.json) separated from competing WebGL suites measured maximum gaps of 182.9, 216.4 and 199.7 ms. Both instrumented runs recorded zero discarded time, including the 60-second extension with 50 view requests. The [live camera test](verification/after/live-motion.json) found no incorrect targets, player drift, instantaneous pose jumps or off-screen aim samples across the two interrupted approaches.

**Live time.** The [cycling run](verification/after/wall.json) completed 182 view requests in the first 25 seconds and reached tick 3,600 at 60,008 ms. Its longest gap was 19.5 ms. A [still-camera trial](verification/after/wall-quiet-stall.json) had a 1,349 ms hitch in the first two seconds and lost 51 ticks, before the first call. This happened even with the other WebGL suites stopped. It rules out camera switching as a necessary cause. The [isolated still-camera repeat](verification/after/wall-quiet.json) passed with 3,600 ticks, a 17.8 ms worst interval and zero discarded time. Both passing runs fired all four service events at ticks 120, 666, 906 and 1,338.

**PASS · Reduced motion and retained resources.** [50 view changes](verification/after/resources.json) · [200 view changes](verification/after/resources-long.json). One canvas, scene, world, renderer, camera and audio graph persisted. The browser reported one context and 44 audio nodes including the destination. The app counted 43. At all checkpoints there were 12 textures and 26 programs. Geometry rose from 57 to 58 at switch 180 of the long run and stayed there through idle. The initial [50-switch trace](verification/after/resources-first.json) failed a strict equality assertion because the page-wide listener count fell from 88 to 87. Counts by event type on the window, document tree and canvas stayed identical. The regression now checks these exact counts, rejects growth in the page total and checks stability through idle.

**PASS · Tab recovery.** The [native switch](verification/after/recovery.json) held tick 1,929 through the first returning frame. Background time increased by 5.3113 seconds. Discarded time was already 0.45 seconds before the switch and did not increase. Releasing W on the other tab left the player stationary on return. The bell envelope returned to zero and the next Map command worked.

**FAIL under heavy concurrent load.** With several WebGL suites running at once, the startup probe saw a 1,631.9 ms interval after roughly 3.65 seconds of animation. The clock discarded 1.133 seconds. The two 60-second probes discarded 0.533 and 0.783 seconds. These were separate from the desktop benchmarks. A timed approach missed its call prompt and a tab became visible before the five-second check finished. The harness now rejects an interrupted hidden interval explicitly. [Startup](verification/after/startup-contention.json) · [Quiet](verification/after/wall-quiet-contention.json) · [Cycling](verification/after/wall-contention.json)

**Harness corrections.** Some initial DevTools-based probes reported an online browser after an auxiliary debugging session disconnected. HTTP interception still recorded zero requests. Those runs were rejected. The inspection keeps the session open until browser teardown, reuses the resource observer where applicable and checks the actual offline flag. Only validated results are included in the [audit summary](verification/after/audit.json). The suite runs sequentially by default.

## Release budget

The self-contained HTML is 666,991 bytes. Its largest minified JS inputs before ZIP compression are `three.module.js` (355,382 bytes), `three.core.js` (190,922) and `controls.ts` (9,686). The packaging script reads the central directory to rank actual compressed sizes and rejects archives above 10,000,000 bytes. The final byte count, archive hash, three largest entries and offline extraction result are kept outside the archive in the repository’s `Repair/RELEASE.json`. Run `npm run package` and `npm run verify:zip` to generate local reports in `.tmp/`. Verification compares every extracted byte to the project and opens the ordinary file without test controls or a server.
