# Nikhil.dev — Phase 6.1 rotary preview

Recovered from the Phase 6 preview archive. The Phase 5 baseline was previously recorded as commit `a80b5ea86d448cca2955d49d6a03c3eb4c052f07`.

## Run on your Mac

Use Node.js 22 or newer (no npm dependencies):

```bash
npm run dev
```

Open http://127.0.0.1:4173. Scroll until the laptop opens completely. The terminal launches automatically. Click inside the input and type to activate the Blender typing camera and the screen-registered keypress animation. Use the green window button to expand the assistant; on mobile the input opens in a readable dialog.

The local assistant works without a key and explicitly labels answers as local.

## Connect the genuine AI service

1. Create a key at https://openrouter.ai/keys.
2. Copy the example file: `cp .env.example .env`.
3. Add your key to `OPENROUTER_API_KEY` in the private `.env` file.
4. Restart `npm run dev`. The status will indicate OpenRouter mode when configured.

The key is used only by the local Node server. The browser never receives it. Requests use the free-only `openrouter/free` model router with an app-wide maximum of 45 requests/day, 12/minute, per-client throttling, a 15-second timeout and 280 output tokens. If unavailable, the app returns labeled local answers rather than a paid fallback. Limits and free model availability are provider-controlled. Production public hosting would need durable/shared quota counters and a deployed protected server route; this prototype keeps counters in memory.

The model receives the full set of public portfolio facts from `dist/portfolio-knowledge.js`, not a full résumé with private details, and cannot execute commands. The terminal is an assistant interface, not an operating-system shell.

## Tests

```bash
npm test
```

Original Phase 5 opening images remain unchanged. The auxiliary typing images are pre-rendered from the original Blender scene, and the keypress animation uses registered key-top polygons rather than a new real-time 3D scene.

To regenerate the typing camera:
```bash
blender -b -t 8 --python tools/laptop_typing.py
```
Run `python tools/encode_typing.py` (requires Pillow) to encode the generated camera frames and export matching screen/key geometry. The existing opening frames do not require re-rendering.

## Phase 6.1 changes

Authentic blog search comes first; project badge clutter is removed. The glass dial tracks scroll, supports click-to-open, angular dragging, mouse wheel and keyboard arrows. A brief procedural detent sounds only after explicit interaction. Laptop player, 45 opening frames, 12 typing frames, geometry, and existing styles were preserved. The Apple brand marks are separate DOM overlays; the physical Blender model was not rebuilt. Local answers recognize common misspellings and some Hindi/Hinglish terms, while the real model receives the full public knowledge context.

For a hosted Worker build, set the host-specific project manifest separately and run `node tools/build-worker.mjs`. The public repository deliberately excludes runtime secrets and the private preview project identity.
 
## Keyboard definition pass

The tilted typing view includes a separate 2.5× resolution Cycles render of the physical keyboard, with larger high-contrast key legends and the full arrow-key cluster. Its 12 compact crops use the original camera and key geometry, and are decoded only once the original scene is ready. It is layered below the existing keypress effects. The original opening and typing images, Blender model and animation code remain unchanged.

To regenerate only this detail pass (Blender and Pillow required):
```bash
blender -b -t 8 --python-exit-code 1 --python tools/render_keyboard_detail.py -- /tmp/keyboard-detail
python tools/encode_keyboard_detail.py /tmp/keyboard-detail
```

## Loading and scroll polish

The existing Blender image sequences are unchanged. The opening poster is preloaded immediately; the loading indicator reports actual settled frame requests. The opener chooses a decoded bitmap resolution and bounded concurrency using viewport width, pixel ratio, memory, CPU and Data Saver hints. Anchor frames are loaded first for useful coverage if a request fails, and a finite loading deadline prevents a stuck loader. The keyboard detail still loads only after the original typing sequence. Below-fold images load lazily; the laptop canvas is not repainted when outside the hero. Section motion uses batched layout reads and only writes changed animation values, while normal native scrolling and reduced-motion support remain intact.

## Outer finish and live time

The first 16 opening frames have a separate higher-sample Cycles render with subtle satin aluminium, sharper rim reflections and a darker polished logo inlay. The original mesh, camera, frame geometry, timing and files remain intact. The finish eases back to the original material as the lid opens, and frame 16 onward uses the existing renders; a failed refined image request falls back to the original. The high-resolution poster is displayed while fully closed. Re-render with `blender -b -t 8 --python-exit-code 1 --python tools/render_shell_detail.py -- /tmp/nikhil-shell`, then `python tools/encode_shell_detail.py /tmp/nikhil-shell`.

Both visible clocks follow the visitor's browser-local time, including exact minutes and midnight rollover. The clear morning palette (8:00 AM scene lighting) is the default on each visit; optional manual lighting previews never alter the actual clock. Either atmosphere control can enable live lighting. The existing typing camera now engages on early input by completing the normal opening sequence, and releases as the sticky hero exits.

## Corner fan navigation

The rotary face and its seven section stops are unchanged. Clicking it unfolds a translucent quarter-disc with five staggered rays and five shortcuts: About, Experience, Projects, Connect, and Résumé. The résumé opens its existing PDF; the other sections remain reachable via all seven dial detents, wheel, keyboard arrows and Home/End. Gentle procedural clicks play only on direct interaction. The fan supports keyboard focus, Escape dismissal, reduced motion, and a compact corner layout on mobile.

## Cross-browser rendering refinement

The original 45 Blender opening frames, corrected shell frames, optical projection geometry, and typing poses stay unchanged. A dedicated worker fetches/decodes/resizes the opening and typing sequences and transfers ImageBitmaps to the main thread; browsers without worker bitmap support use bounded main-thread decoding. Evenly spaced opening poses allow progressive playback if a visitor scrolls before all requests settle. The terminal appears when an actually displayed pose exposes the screen, remains visible throughout the hero exit, and preserves the transcript on return. API availability is independent of terminal visibility. Its greeting is ready immediately. Video playback and typing warmup are deferred until the camera settles, and nested compositing effects are suspended during pose movement. The high-resolution keyboard detail still overlays the original registered physical poses.

## Cloudflare production deployment (Free plan)

This uses Workers Static Assets for all HTML/CSS/JS and CDN-cached renders, with only `/api/*` running the Worker. The production build copies every original frame byte-for-byte and versions the asset directory and scripts, so browsers can cache the heavy renders without mixing old camera geometry with new assets. No token is required for the local build.

1. Push the `phase-6` branch to GitHub.
2. Open Cloudflare Dashboard → Workers & Pages → Create → Import a Git repository. Connect `nikhilsingh7777/nikhil.dev`, select `phase-6` as the production branch and name the Worker `nikhil-dev`.
3. Use repository root `/` in the Cloudflare dashboard (`.` locally), Build command `npm test && npm run build`, Deploy command `npx wrangler deploy`. Stay on Workers Free. Only the `/api/*` routes invoke compute; static assets are served directly.
4. In Settings → Variables and Secrets, add the **secret** `OPENROUTER_API_KEY` at runtime (not in the Git repo or build variables). Without it the assistant serves local portfolio knowledge. The provider's free-model quota applies; per-isolate request throttling is best-effort, not a global quota.
5. Open the deployment's assigned `workers.dev` URL and verify opening, keyboard, navigation, and AI status. Add `nikhildev.in` as a custom domain only after you own the domain and configure it as an active Cloudflare zone.

If the first build ran on `main`, change Settings → Build → Production branch to `phase-6`, select a valid Cloudflare build API token, and trigger a fresh build from the updated branch instead of retrying the old `main` build. The `phase-6` repository root contains both `package.json` and `wrangler.jsonc`; the older Phase 5 branch does not have the Phase 6 build configuration.

For manual deployment from your own authenticated terminal: `npm run deploy`. To configure the key safely: `npx wrangler secret put OPENROUTER_API_KEY` (enter the value at its hidden prompt).

### Visitor counter
The Atmosphere panel eye button reveals the shared count. It starts at a configured baseline of 500; the actual number of tracked anonymous browser profiles is separate. A local random browser ID is registered once per browser storage profile; reloads do not increment it, clearing storage or switching profiles may. The SQLite-backed Cloudflare Durable Object receives one registration per page load, deduplicates IDs atomically, and persists across deployments. No IP address, personal data, or third-party analytics service is stored by the counter. Wrangler creates the namespace through the visitors-v1 migration.
