# Remaining gaps

## FAIL · Sustained 60 FPS on Intel UHD

Balanced at 1920 × 1080 delivered **55.94 FPS** across three full runs, a gap of 4.06 FPS. The slowest leg was walking, at 51.31–53.51 FPS. The map was close to refresh rate. Economy at 1280 × 720 reached **59.84 FPS** overall, including one 216.5 ms hitch. All six runs completed service without discarding simulation time. Both buffers, antialiasing and reflection dimensions stayed fixed.

The cost probes point to the covered stalls, nearby streets, pier, wet paving and reflection work, with different hot spots along the route. Next, break the market racks into separately culled bays, move the most distant foliage to a simpler silhouette and measure GPU time on the walking leg. Check the results against the opening, market and berth before retaining a change. See [measurements](VERIFICATION.md).

Run `npm ci`, `npm run profile:route` and `npm run benchmark:desktop` in a foreground session. The built-in Settings benchmark also exports intervals. The measured route starts in first person as in the first build. **UNVERIFIED** sustained FPS in third person. A separate run with the walker enabled would quantify its extra articulated meshes.

## FAIL intermittently · Very long foreground stalls

When several WebGL tests ran concurrently, one startup probe had a 1,631.9 ms interval. Two 60-second tests also saw 1,032.4 and 1,282.4 ms intervals. The shared 60 Hz clock advances at most 30 ticks per frame. It discarded 1.133, 0.533 and 0.783 seconds respectively, so service can lag wall time. A [separate still-camera run](verification/after/wall-quiet-stall.json) also lost 0.85 seconds in a 1,349 ms hitch before the first call. The underlying cause is unconfirmed. The cap avoids a catch-up spiral. See the [verification report](VERIFICATION.md) for the reruns.

Run `npm run test:audit -- startup quiet wall` in the foreground. To stress the machine, start `npm run test:audit -- schedules` and `npm run test:offline` in separate terminals at the same time. This can expose stalls but their duration will vary. Next, trace CPU and GPU scheduling around stalls over 500 ms and separate driver contention from time spent in the engine before adjusting the catch-up policy.

## UNVERIFIED · Listener assessment on speakers or headphones

The Web Audio tests cover signal energy, mute, volume, engine pitch, stereo, shelter filtering and bell triggers. Perceived mix and clicks on physical hardware still need a listener. Browser capture cannot establish that result.

Run `npm run test:audio` and `npm run test:audit -- bells reverse`. For a listening check, open `dist/index.html`, enable sound with **M**, move under the market awning and back onto the quay, turn past the ferry and sweep volume. Call three times after each clearance. Keep the second arrival muted and unmute while docked. Expect one strike at the first and third arrivals only.

## Boundaries of the checks

- First paint took 1.52–2.02 seconds in the three dedicated fresh-profile launches. This is initial offline scene preparation. It can still take longer on slower graphics drivers. Run `npm run test:cold` to measure first paint and early frame gaps separately.
- In very tight spaces the third-person camera retracts to eye level and temporarily hides the body to avoid looking through it. It extends again when there is clearance. Walk near a wall and turn with the arrow keys to check. The camera sweep covers collision footprints and the main canopy, not every decorative cable.
- Touch input was tested with Chromium emulation at 390 × 844. Physical handset behavior is unverified. Run `npm run test:interactions` and `npm run test:perspective` for the automated checks, then repeat the walk, call and pinch gestures on the intended handset.
