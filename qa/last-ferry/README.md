# The Last Ferry · Release inspection

**Result — FAIL on three quality checks.** The offline game launches and the ferry completes service. One verified offline run paused for 1.80 seconds at startup. Two more issues affect keyboard users and the view of the ferry during an interrupted approach. No loss of world state, duplicate service, or replayed bell was observed.

Tested [Last-Ferry.zip](../../Last-Ferry.zip) from [5df6236](https://github.com/PREETCHAUHAN2005/PlayingWithAstra/commit/5df623616f072edc108f143f51020981ebb3e9e0). Only the inspection report and evidence are added. The game, distribution, tests and ZIP are unchanged.

| Check | Result | Main observation |
| --- | --- | --- |
| Package and first launch | PASS | 2,215,657 bytes, 77 matching entries, local WebGL2 page, 19/19 tests passed |
| 1 · Interrupted camera | PASS continuity, FAIL framing | Exact pose, lens, selection and player position preserved. The ferry briefly slips below the view. |
| 2 · Duplicate input and sound | PASS | Three accepted calls and three departures. Enabled, muted and re-enabled arrivals produced 1, 0 and 1 bells. |
| 3 · Seeded replay | PASS | All six 60-second schedules finish on tick 3,600 with matching state. |
| 3 · Live rendering | FAIL cold start, PASS after warm-up | A fresh browser can stall before the first input. The warmed run advanced 3,601 ticks in 60.008 seconds. |
| 4 · Recovery and repeated views | PASS recovery, FAIL keyboard focus | No catch-up, stuck input, returning bell, or steadily growing resource counts. Disappearing buttons lose keyboard focus. |
| Physical speaker or headphone output | UNVERIFIED | Listening checks used the recorded browser mix. |

## Ranked findings

### 1. Medium · FAIL · The opening stalls on a fresh launch

**Reproduce** — Launch a fresh Edge profile offline at 1024 × 768. Open the extracted `dist/index.html`. Leave Walk alone and sample successive animation timestamps from the first frame. Repeat with `#test` for tick and dropped-time counters.

**Expected** — The opening should keep moving. The game should avoid extended stalls that exceed the 500 ms catch-up budget.

**Observed in Edge** — The plain page had a 1,415.3 ms gap between the first two sampled frames. A separate run with diagnostics showed 1,698.3 ms and advanced only 30 ticks, recording 1.1833 seconds dropped. From the four-second warm-up sample at tick 169 to tick 3,770, another 60,007.7 ms elapsed with 50 mode changes and no additional drop. [Startup samples](evidence/startup.json)

**Source review and inference** — [FixedClock](../../src/simulation/clock.ts#L29-L40) limits a frame to 30 steps. This explains the tick deficit. The reason for the long frame itself is UNVERIFIED. The plain-page gap preceded any camera command.

**Smallest regression test** — In a fresh profile on the same test machine, sample the first four visible seconds with no input. Flag any initial frame gap above 500 ms or increase in dropped time. Keep the test of the catch-up limit separate.

### 2. Medium · FAIL · Keyboard focus disappears after activating a temporary control

**Reproduce** — Walk into range, Tab to **Call F-07** and press Enter. In Map, Tab to the selected F-07 marker and press Enter. In Inspect, activate the current subject to cycle to Signal.

**Expected** — When a button disappears, keyboard focus should remain visible on a usable control or the canvas.

**Observed in Edge** — All three actions worked. The active element became `BODY` with no outline and stayed there after the blends. Tab recovered focus on Map after the call and Previous landmark after the marker. Browser focus itself remained active. [Focus trace](evidence/access.json) · [Before Enter](evidence/call-focus.jpg) · [After Enter](evidence/call-after.jpg)

**Source review** — The interface hides the [call action](../../src/ui/controls.ts#L95-L100), [subject controls](../../src/ui/controls.ts#L356-L362) and [map labels](../../src/ui/controls.ts#L381-L394) without transferring focus.

**Smallest regression test** — Tab to the call button and press Enter. On the next frame assert that `document.activeElement` is visible, focusable and matches `:focus-visible`. Repeat on the marker and subject after the transition settles.

### 3. Low · FAIL · The interrupted Inspect view briefly loses sight of the ferry

**Reproduce** — With reduced motion off, call at tick 114, then Inspect. Press 1 at tick 622, 2 at 657 and 3 at 669. Resize from 1366 × 768 to 1024 × 768 after tick 694. Repeat at the original size.

**Expected** — Keep the selected ferry readable through the final approach, including the short period when the dock signal changes. This is a visual assessment based on the brief.

**Observed in the rendered replay** — At docking, F-07 remained selected. During the final Inspect blend its aim point went below the 768 px viewport for seven frames, ticks 700–706, peaking at y = 777.19 px. Without resizing it went below the viewport for twelve frames, ticks 698–709, peaking at y = 800.17 px. The controls covered much of the remaining visible deck. Both views centered the ferry at y = 384 px when settled. The screenshots show a sliver of the deck. In the separate [live run](evidence/live-motion.json), the aim point also left the screen during the inbound retarget for 14 sampled frames (ticks 380–393). It stayed in bounds on that run’s docking retarget. [Projection trace](evidence/framing.json) · [Resized](evidence/narrow-703.jpg) · [Original width](evidence/wide-703.jpg) · [Settled](evidence/arrival-settled.jpg)

**Smallest regression test** — Replay those three keypresses and project the [F-07 aim point](../../src/camera.ts#L25-L32) with each rendered camera. Check that it remains inside the viewport during the final Inspect blend at both sizes. Include a screenshot at tick 703.

| Tick 703 · F-07 at the bottom edge | Tick 738 · Inspect settled |
| --- | --- |
| ![Most of F-07 is behind the lower edge or the controls.](evidence/narrow-703.jpg) | ![The docked ferry is centered again.](evidence/arrival-settled.jpg) |

## Probe 1 · Interrupt at the worst instant

**PASS — live Edge controls.** Starting in Walk, I walked into range, called with E, then used 3 → 1 → 2 → 3 twice. Reduced motion was off. The first Map blend was 39.36% complete at the interruption, the second 38.66%. Walk was only 13.59% and 13.52% complete when Inspect took over. The second sequence switched to Walk at tick 1,795, docked at 1,803 and switched to Inspect at 1,804. During the last blend W and Right Arrow changed the orbit. Player position and heading held, F-07 stayed selected, and returning to Walk restored the saved player pose. [Live event and frame measurements](evidence/live-motion.json)

**PASS — rendered replay at controlled 60 Hz.** I walked with W+D for 60 ticks, W alone for 54, then called. Both repeats used the same controls with a synthetic clock. During Walk I acquired pointer lock through Settings → Capture mouse. The last Inspect request released it. W and Right Arrow for seven ticks changed orbit angle from 0.49 to 0.28 radians and elevation from 0.255 to 0.43. Map pan, zoom and the player stayed fixed.

| Sequence | Map → Walk | Walk → Inspect | Largest position, rotation and vertical FOV step in first three frames |
| --- | ---: | ---: | --- |
| Inbound, controlled | 39.64% | 18.01% | 0.0431 m · 0.0834° · 0.0084° |
| Docking, controlled | 39.83% | 17.82% | 0.0423 m · 0.0812° · 0.0081° |
| Live, all eight mode requests | See above | See above | 0.0771 m · 0.0869° · 0.0186° |

**Instantaneous maximum across both methods** — 0 m, 0° rotation and 0° vertical FOV. The displayed pose also matched the stored origin exactly. The brief's limits are 0.001 m, 0.1° and 0.1° at interruption. Each table entry measures the largest individual frame step per component after a request. These include deliberate movement.

**Resize** — Both tests changed from 1366 × 768 to 1024 × 768. At the resize callback the vertical FOV and vertical projection scale held. In the arrival run the horizontal scale changed from 1.4753 to 1.9680. One frame later the vertical FOV went from 41.724° to 42.745°, then settled at 45.256°. That 1.022° step is observable. It is consistent with the [aspect-dependent Inspect destination](../../src/camera.ts#L200-L213) and the ongoing blend. The first frame after resizing during Walk changed 0.205° instead. No reset to a default lens was observed. Across the full controlled blends the largest single steps were 2.5850 m, 1.9232° and 1.0219°. Over the eight live transitions the corresponding maxima were 3.0559 m, 2.6244° and 1.3614°.

[Camera measurements](evidence/camera.json) · [Per-frame poses](evidence/poses.csv). The [inbound](evidence/inbound-pre-redraw.jpg) and [docking](evidence/arrival-pre-redraw.jpg) pre-redraw captures were taken with the test clock stopped after the canvas resized and before its next draw. They show the cleared buffer. They cannot establish a live blank frame.

Captured frames in tick order

- **Inbound** · [194 Inspect](evidence/inbound-start.jpg) → [229 Map](evidence/inbound-map.jpg) → [238 resized](evidence/inbound-resized.jpg) → [241 Walk](evidence/inbound-walk.jpg) → [244 Inspect](evidence/inbound-inspect3.jpg) → [310 settled](evidence/inbound-settled.jpg)
- **Arrival** · [622 Inspect](evidence/arrival-start.jpg) → [657 Map](evidence/arrival-map.jpg) → [669 Walk](evidence/arrival-walk.jpg) → [672 Inspect](evidence/arrival-inspect3.jpg) → [695 resized](evidence/arrival-resized.jpg) → [738 settled](evidence/arrival-settled.jpg)

## Probe 2 · Two inputs, one arrival

**PASS — live Edge controls and recorded output.** The browser delivered a trusted click at tick 271 and a trusted E keydown 7.6 ms later on the same tick. E was held for 2.011 seconds with 31 repeated keydowns. The click arrived first. The recorded IDs below are separate service events. Each docking lasted exactly 240 ticks.

| Cycle | Accepted call ID @ tick | Arrival ID @ tick | Bell triggers | Departure ID @ tick | Clear at tick | Listen |
| --- | --- | --- | ---: | --- | ---: | --- |
| On, duplicate inputs | 1 @ 271 | 2 @ 1,835 | 1 | 3 @ 2,075 | 2,507 | [One bell](evidence/cycle-1.webm) |
| Muted through docking | 5 @ 2,528 | 6 @ 3,823 | 0 | 7 @ 4,063 | 4,495 | [Ambience resumes](evidence/cycle-2.webm) |
| On, after clearance | 9 @ 4,503 | 10 @ 5,804 | 1 | 11 @ 6,044 | 6,476 | [One new bell](evidence/cycle-3.webm) |

The browser scheduled seven partial attacks together on each enabled arrival. I counted each simultaneous group as one strike. Unmute at tick 3,835, 12 ticks after docking, produced no attack. Bell envelope gains stayed at zero as ambient sound returned. The captured 392 Hz peaks near 130 ms were −38.7 dB and −38.3 dB on the enabled arrivals. The [arrival handler](../../src/audio.ts#L148-L163) marks each ID as seen before checking mute state. I listened to all three short recordings of the 48 kHz master output. [Input, service, envelope and analyser log](evidence/bells.json)

**PASS — simulated reverse order.** E immediately hid the action. A programmatic click on that hidden button in the same tick and 39 repeated keydowns over two simulation seconds produced one accepted call, one arrival (ID 2), one group of attacks and one departure. This run measured scheduling only. [Reverse-order trace](evidence/reverse.json)

## Probe 3 · Equal time and equal state

**PASS — synthetic schedules driving the extracted page.** Each run kept the WebGL renderer active at 768 × 432 with the page visible. The shipped `#test` API exposes snapshots. It has no seed setter. Before the first scheduled frame the harness used DevTools to initialize the in-memory world with seed 9143, restart it, and put current and previous player positions at (3.35, 2.50). The only world action was E after tick 120 at 2,000 ms. The comparison ran with a quiet Walk camera and with Map → Inspect → Walk requested every 137 ms through 25 seconds. The harness delivered each request just before the first frame at or after its scheduled time.

| Schedule | Samples per run, including t = 0 | Quiet / cycling requests | Final tick, both | Maximum elapsed tick error | First differing browser state |
| --- | ---: | ---: | ---: | ---: | --- |
| 30 Hz | 1,801 | 0 / 182 | 3,600 | 0 | None |
| 60 Hz | 3,601 | 0 / 182 | 3,600 | 0 | None |
| 144 Hz | 8,641 | 0 / 182 | 3,600 | 0 | None |

The clock matched `floor(frame × 60 / Hz)` at every sample. Across 28,086 samples there were zero hidden frames, missed renderer advances, invalid camera transforms or extra animation callbacks. Every sample had draw calls and triangles. The 30 Hz schedule exposes only even ticks. The 144 Hz schedule samples some ticks repeatedly. Matching browser samples agreed exactly with the quiet 60 Hz run on position, heading, speed, service, event IDs and ticks, arrivals, wind segment, gust, sweep and player state.

| Event | Tick | Ferry (x, z) in m | Gust | Gust segment in ticks |
| --- | ---: | --- | ---: | --- |
| Called #1 | 120 | (−3.9300, −10.4000) | 0.606494 | 0–225 |
| Docked #2 | 666 | (7.6000, −7.1800) | 0.945271 | 640–973 |
| Departing #3 | 906 | (7.6000, −7.1800) | 0.269293 | 640–973 |
| Cruising #4 | 1,338 | (22.5000, −10.4000) | 0.296190 | 1,114–1,424 |
| End, still cruising | 3,600 | (−7.7450, −10.4000) | 0.735316 | 3,394–3,735 |

[Browser comparisons and trace hashes](evidence/browser-comparisons.json) · [One row per tick](evidence/state-by-tick.csv) · [Frame and clock results](evidence/schedules.json)

**Independent source comparison** — The `firstDivergence` field in the clock results compares Edge against the archived TypeScript world run in Node. The first unequal floating-point value was heading at tick 147 (158 on the even-tick schedule). The largest coordinate difference was 3.56 × 10⁻¹⁵ m or less, below the 10⁻¹⁰ comparison tolerance. Both camera variants showed the same rounding.

**Live rendering with a simulated starting position and key events** — Two additional cold starts used native animation timestamps after releasing the initial frame. Both showed the page as visible throughout and drew geometry on every sampled callback. Each made the same request at tick 120 and produced the four events above.

| Native run at 1024 × 768 | Elapsed | Callbacks | First long interval | Ticks discarded | Final tick |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Quiet](evidence/wall-quiet.json) | 60,007.9 ms | 3,536 | 1,132.2 ms | 37 | 3,563 |
| [Cycling](evidence/wall.json) | 60,007.9 ms | 3,477 | 1,798.1 ms | 77 | 3,523 |

Elapsed time first diverged from the expected tick count on the initial long interval in both runs. In the cycling run the first due view change was delivered **after** that gap. No further time was discarded. Differing startup intervals explain the 40-tick difference at the end. These were separate wall-clock runs. Only the synthetic schedules held the timestamp sequences identical.

## Probe 4 · Real browser recovery

**PASS — headed tab switch.** In a separate Edge window I held W as the arrival bell decayed, activated a second tab, sent the W release there and waited five seconds. Edge emitted trusted blur and visibility events. The game was hidden for 5.292 seconds. Tick 1,950 held through the first returning frame. The clock added 5.328 seconds of background time, including frame boundaries, with no added drop. Position and heading stayed fixed through tick 2,015. Bell gain fell to zero and stayed there while the master returned to 0.62. The canvas regained a solid focus outline and 1 opened Map. [Recovery trace](evidence/recovery.json)

**PASS — denied pointer lock.** A local iframe allowed scripts and withheld pointer-lock permission. Edge raised a trusted `pointerlockerror` and the expected sandbox warning. The game displayed its [drag hint](evidence/denied.jpg). Drag changed yaw from 0.105 to −0.2406 radians. Left Arrow changed it again, with keyboard focus on the canvas. [Input trace](evidence/access.json)

**PASS — reduced motion and repeated views.** After enabling sound and selecting Reduced motion in Settings, 12 warm-up requests and 50 further changes all reached progress 1 immediately. One canvas, scene, renderer, camera, world and audio graph persisted. Edge reported one AudioContext and 44 nodes including the destination. The app reported 43 nodes. Fourteen sources started and the count never increased. Across 12 checkpoints, the listener count held at 87 including the harness's offline monitor. Counts by event type also stayed fixed. Textures remained at 12 and programs at 26. Geometries rose from 57 to 59 at the 30th change and stayed there through idle. [50-change measurements](evidence/resources.json)

A [separate 200-change run](evidence/resources-long.json) started measuring after 1,800 ticks. Geometries went from 57 to 59 by change 10, then held at 59 through change 200 and idle. Listener, texture, program and audio node counts were unchanged. No non-finite camera transforms or lost WebGL contexts appeared across 4,174 monitored frames. This bounds the observation to the tested interval.

## Scope and evidence

- **Live browser** — Edge 159.0.4402.78 on Windows, Intel UHD Graphics via ANGLE D3D11. The tab recovery test was headed. The other browser runs were headless. Fresh local extraction, offline browser contexts, external page requests blocked. Before inspecting game source I used Walk, Map, Inspect, sound, movement, E and resize on the ordinary file URL. [Opening](evidence/opening.jpg) · [Map](evidence/map.jpg) · [Switch in reach](evidence/near.jpg) · [Interrupted return](evidence/retarget.jpg)
- **Instrumentation** — Native browser animation timestamps for live tests. Playwright drove keyboard and pointer events. The tab switch used native visibility events. Controlled runs supplied animation timestamps to the shipped page. No desktop FPS claim is made. I repeated the instrumented runs where a diagnostics disconnect changed the browser's online indicator. The reported repeats stayed offline.
- **Package and tests** — [ZIP inventory and hashes](evidence/archive.json) · [19 test results](evidence/tests.txt). Node 24.10.0 used matching dependencies outside the extraction. Both `npm test --offline` and `tsc --noEmit` passed. No build, packaging or repair ran. SHA-256 of the original archive is `ec5c2862b5a28b0265adccff04343456441ef1031210a1449cde6ff6bf5454b5`.
