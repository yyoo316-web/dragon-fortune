# Dragon Fortune Deluxe 3.0 alpha 1 — private testing only
Base: production main commit 333a6598695ff6a64556e098e998c06ab7e9e22d.
This branch is not a Play release. Do not merge or publish to the existing Pages origin without approval.
The TWA package and versionCode are intentionally unchanged until Play version verification and release approval.

## Test on a computer
1. Download this branch archive and unpack into a separate directory.
2. In that directory run `python3 -m http.server 8083 --bind 127.0.0.1`.
3. Open http://127.0.0.1:8083/index.html in a browser, not the production game address.
4. Test normal spin, free spins, Hold & Spin, Dragon Power, settings, music/mute, English/Português and low graphics. This local origin uses separate browser storage; do not import real player data.
5. To test a fresh session use another browser profile or port.

## Work included
* New original dragon header art, red/gold cabinet styling, bounded win and awakening animations.
* Original dragon roar generated for this project. Mechanical reel/start/stop, coin and fire cues are remastered from existing project assets (see original SAMPLE_CREDITS.md), converted to compact mono PCM. Existing optional music and win fanfares preserved.
* English and Portuguese interface, auto-detect and selectable preference. Translation is an alpha and additional uncommon dynamic messages need native-speaker review.
* Auto/High/Low graphics profile; honors device memory/CPU hints and reduced-motion, caps particle budgets and canvas resolution. Audio decodes at most four cues concurrently.
* Core math and saved progression logic unchanged; new presentation settings isolated to dfd_presentation_v3.
* Existing package ID, signature references and release versionCode remain unchanged. No ads, IAP, or deployment changes.

## Validation
Run `node --test validation/tests/*.cjs validation/cache.test.cjs` and `node validation/audit.cjs ../js/save.js`.
Browser smoke requires Playwright/Chromium: `npm install --no-save --no-package-lock playwright@1.62.1 && npx playwright install chromium && node validation/browser-smoke.cjs`.
Device QA required: low-end Android device, offline reboot, migrations with synthetic data, audio playback and real-world memory, performance, and Portuguese review.
No live users or Play Console settings have been modified.
