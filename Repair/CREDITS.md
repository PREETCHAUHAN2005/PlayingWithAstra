# Credits

The Last Ferry is an original, fictional harbour study for PlayingWithAstra. The setting takes inspiration from the Konkan coast. Pier 03, F-07 and the harbour chart are fictional.

## Art and sound

All buildings, palm fronds, lamps, steps, fishing gear, signs, figures and the ferry are generated in the project. GLSL, canvas and deterministic noise supply the water, wet paving, sky, charts, shadows, lettering and weather. The interface icons use inline SVG. Type uses locally installed system fonts. The rain, surf, engine, wind, market sounds and bell use Web Audio synthesis. No recordings, image packs, downloaded models or third-party fonts ship with the scene.

The walker, raincoat, cap and pack are original procedural geometry. The before and after images in `verification/` are captures of the actual WebGL application in Chromium-based Edge. The scene does not load them. The scripts in `scripts/audit/` adapt this project's first release inspection for local reruns.

## Runtime library

[Three.js r187](https://github.com/mrdoob/three.js/tree/r187) is © 2010–2026 three.js authors and distributed under the MIT License. The [complete notice](LICENSES/three.txt) is also embedded in `dist/index.html`. This license applies to Three.js.

## Development tools

Node.js and npm run the scripts. TypeScript, @types/node and @types/three check types. esbuild bundles the program, fflate packages it, Prettier formats source, and playwright-core drives a locally installed Chromium executable for browser verification. The exact dependency tree is in `package-lock.json`. These tools and the browser are installed separately from the release.
