# The Last Ferry

A small, explorable Konkan harbour just after sunset. Walk through the covered fish market, follow Market Lane back to the quay and call the cream ferry to Pier 03. Watch its wake settle as the signal turns green.

![F-07 passing Pier 03 in the rain, captured in the running application](verification/opening.jpg)

**Switch perspective in Walk** with **V** or the **FPP / TPP** button at the top right. First person opens at eye level. Third person follows a walker wearing a yellow raincoat and a teal pack. The camera pulls in near walls and under the market canopy. Both perspectives use the same position, heading, controls and call radius. Returning from Map or Inspect restores your choice. The benchmark restarts in first person.

[Compare the two builds](verification/compare.html) · [Third-person Walk](verification/after/third-person.jpg) · [In motion](verification/after/stride.jpg)

## Play offline

Extract **Last-Ferry.zip** and double-click **[dist/index.html](dist/index.html)** in a current WebGL2 browser with hardware acceleration enabled. The file also works on its own. Everything needed to play is inline. Sound starts muted.

### First crossing

1. Press **1** for the live chart. Find **F-07** on the dashed circuit and the amber **Call box** by Pier 03. **2** returns to the street.
2. Walk toward the amber marker. From the untouched opening pose, hold **W + D** together for about a second, then **W** alone for another second. Turn with the arrow keys or drag if needed.
3. Within 2.35 m, press **E** or tap **Call F-07**. “Called” confirms the request. The signal pulses, and F-07 takes the next safe approach. Enable sound with **M** before it arrives to hear the bell.
4. Press **3** to follow the boat and **1** midway through the move to see the same approach on the chart. Press **2** to watch from the pier. F-07 rests for four simulation seconds. Another call is available once it has cleared the berth.

### Controls

| Action | Keyboard | Pointer or touch |
| --- | --- | --- |
| Walk | **2**, WASD, Shift to run, arrows to look | Walk, drag to look, hold the movement pad buttons |
| First / third person | **V** in Walk | Tap FPP or TPP |
| Call F-07 | **E** in reach | Call F-07 or tap the physical box |
| Live chart | **1**, arrows or WASD to pan | Map, drag to pan, select a marker |
| Inspect | **3**, arrows to orbit, **Q** cycles targets | Inspect, drag to orbit, use the arrows beside the target name |
| Zoom and reset | **+**, **−**, **Home** | Scroll, pinch or use the right-hand controls |
| Return | **Esc** releases mouse capture or returns to Walk | Walk |
| Sound and guide | **M** and **H** | Speaker and question mark |
| Diagnostics | Backtick | Settings → Diagnostics |

Click the ferry, striped signal or lighthouse in the 3D view to inspect it. The chart starts with F-07 selected. Tapping the selected marker or its name opens inspection. Tapping the call-box marker returns to your saved walk location. Switching views during a move immediately changes the destination.

The sliders icon opens volume, graphics, reduced motion, movement pad, optional mouse capture and the local benchmark. Touch devices get the pad automatically. Drag look works without mouse capture. Reduced motion cuts between cameras, suppresses boat roll and canopy motion, and softens rain. The ferry keeps moving while a menu is open. Switching tabs clears held input and excludes hidden time.

[Harbour chart](verification/chart.jpg) · [Moving inspection](verification/inspection.jpg) · [Arrival](verification/docked.jpg) · [Market](verification/market.jpg) · [Lane](verification/lane.jpg) · [Quay](verification/quay.jpg)

## Develop

Use Node.js 22.18 or newer and npm. Dependency installation may need a connection. The app itself never needs one.

```sh
npm ci
npm run build
npm test
```

`npm run dev` watches `src/` and serves the same self-contained file on `http://127.0.0.1:3000/`. Reload after edits. `npm run build` type-checks and bundles an ES2022 IIFE, styles, icons and the Three.js notice into one HTML document. `npm run format:check` checks source formatting.

### Verify the build

Browser scripts use playwright-core and a **separately installed** Edge, Chromium or Chrome with WebGL2. Set `CHROME_PATH` to the executable if it is outside the common install locations. The scripted browser context runs offline.

```sh
npm run results
npm run test:offline
npm run test:repairs
npm run test:audit
npm run profile
npm run profile:route
npm run package
npm run verify:zip
```

- `npm run results` reproduces the seeded replay, frame schedules and berth sweep. `npm test` includes their assertions plus controls, route, camera, clock, benchmark maths and release checks.
- `npm run test:repairs` checks cold boot, both perspectives, keyboard focus, denied mouse capture and the two interrupted landings. `npm run test:audit` runs the full inspection, including a real foreground tab switch. Allow several minutes and keep the test browser in front. To repeat one probe use e.g. `npm run test:audit -- framing`. Each invocation creates a new `.tmp/inspection-*` directory with per-probe logs and an `out/audit.json` summary. Set `CHROME_PATH` for the standalone tab test on systems without Edge.
- `node scripts/frames.mjs` captures the fixed camera sequence in `.tmp/frames`. `npm run profile:route` isolates nine draw groups at six frozen points along the built-in route. Only the real-time benchmark measures desktop FPS.
- `npm run test:offline` runs `test:browser`, `test:interactions` and `test:audio`. The first two drive the built file. The third measures the production Web Audio graph. Run a single script with `-- --record` to refresh its evidence in `verification/`. Without that option, results go to `.tmp/`.
- `npm run profile` isolates draw groups at the opening pose at 960 × 540. Add `-- --balanced` for 1920 × 1080 or `-- --economy` for 1280 × 720. Read [the measurement notes](VERIFICATION.md) before comparing those timings.
- `npm run package` rebuilds, runs the automated Node suite, and writes `Last-Ferry.zip`. It fails above 10,000,000 bytes. `.tmp/budget.json` lists the final disk size, ZIP directory sizes and minified script contributions.
- `npm run verify:zip` checks every file against the working tree, extracts to a fresh directory under `.tmp/`, and uses the normal file URL with networking disabled to check boot, drawing, map selection, inspection and return. `.tmp/release.json` contains the result and size report. Both reports stay outside the ZIP.

### Measure local performance

The benchmark restarts the world. Use a foreground tab on a hardware-accelerated display at 60 Hz or faster. In Settings choose **Balanced**, enter the display refresh rate if known, then **Run 3 times**. Stay in the tab. Each run warms up for 10 seconds and records 20 seconds each of walking and calling, chart use and moving inspection. Choose **Economy** and repeat. **Export JSON** downloads all completed runs in this session, including individual frame intervals. Hidden tabs cancel an unfinished run. **Stop** or **Esc** also cancels.

For a scripted alternative, run `npm run benchmark:desktop` with the browser visible. It runs three trials at each quality and saves the exports to `.tmp/benchmarks/`. Optionally set `DISPLAY_HZ` to your known refresh rate. `npm run benchmark` is the headless diagnostic variant. Check the exported renderer name before drawing hardware conclusions. Run `npm run report` for the included results or `npm run report -- path/to/Last-Ferry-benchmark.json` to recalculate the interval statistics for your export and print Markdown tables.

Balanced caps normal drawing at 1920 × 1080 and Economy at 1280 × 720, keeping the window aspect ratio. The benchmark fixes the buffer to those exact dimensions at pixel ratio 1. Economy reduces rain, reflection resolution and paving detail. Both presets use the same collisions, ferry service and clock.

## Source map

| Path | Responsibility |
| --- | --- |
| `src/main.ts` | One animation callback, event delivery and optional `#test` diagnostics |
| `src/simulation/` | Renderer-independent world, 60 Hz clock, berth planning, weather, movement and collisions |
| `src/camera.ts` | Saved walk pose, live targets, chart projection and interruptible short-arc blends |
| `src/render/` | Procedural meshes, materials, chart, lighting, rain, reflections and wake |
| `src/render/walker.ts` | Jointed walker, ground contact and stride animation |
| `src/audio.ts` | One gesture-unlocked synthesizer, spatial mix and arrival envelopes |
| `src/ui/`, `src/benchmark.ts` | Accessible controls, diagnostics, timed route, statistics and JSON export |
| `tests/replay.ts` | Seeded world input replay and state comparison independent of the renderer |

See [verification and performance](VERIFICATION.md), [known gaps](MISSING.md) and [credits and license](CREDITS.md).
