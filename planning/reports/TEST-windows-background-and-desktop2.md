# TEST-windows-background-and-desktop2 — report

Agent: claude-opus
Result: done

## Journey status
No creator journey changed (test infrastructure only; packaged builds and normal dev starts are untouched: every path is behind `testHooksOn` = unpackaged + MM_TEST_HOOKS=1 + isolated MONTAGE_USER_DATA).

## What and why
Owner: test windows kept taking over the screen. Manager's known causes fixed first, then desktop placement.

1. **maximize leak (fixed first).** `win.maximize()` (startup plan + picker hand-off reveal) shows AND activates the window even in background mode. In quiet modes (`background`/`desktop`/`hidden`) `BrowserWindow.prototype.maximize` now sets bounds to the work area of the window's display and reveals with `showInactive()` (background) — logged `suppress:maximize`. Quiet modes also never start fullscreen (first-run fullscreen plan cleared). `src/main/index.ts` `installTestWindowBehaviour` + one line in `createWindow`'s test-mode reveal code (Overlap-ok scope respected).
2. **`Page.bringToFront` from checks** can activate the OS window (and on another virtual desktop would switch the owner to it). Now sent only when `MM_TEST_WINDOW_MODE=foreground` in `checks/lib/fresh.mjs` (used by most checks), `checks/lib/profiles.mjs`, and 20 individual checks. `browser-overlay-probe.mjs` no longer forces foreground (CDP/DOM clicks only). Audit result: the only remaining foreground user is `browser-real-clicks.mjs` (real OS mouse input; also spawned by `qa-ui-harness.mjs`), listed with its reason in docs/TESTING-WINDOWS.md.
3. **Virtual desktops.** New `MM_TEST_WINDOW_MODE=desktop` (alias `desktop2`), the default under test hooks and in `npm run qa:ui`: background behaviour + each window moved to another desktop when first shown (revealed at opacity 0, moved, opaque again → no flash on the owner's desktop). Mapping lane A → Desktop 2, lane B → 3, other → 4; `MM_TEST_DESKTOP=<n>` override; never the owner's current desktop (foreground window's desktop, else `CurrentVirtualDesktop`); next existing of 2–4, else background with a one-line hint "create a second desktop with Win+Ctrl+D". Desktops read from `HKCU\...\Explorer\VirtualDesktops\VirtualDesktopIDs`; never created.
   - The move uses the documented `IVirtualDesktopManager::MoveWindowToDesktop`, which only works for the calling process's own windows, so it runs in the Electron main process: `src/main/testDesktop.ts` via **koffi 3.3.7 (MIT)** FFI, a devDependency loaded lazily with a runtime `createRequire` (not bundled, not packaged). Recorded in docs/DEPENDENCIES.md; `npm audit --omit=dev`: 0 vulnerabilities.
   - **Codex decision:** koffi FFI instead of a hand-built N-API addon: no C++ toolchain/Electron-headers build step for a test-only helper, prebuilt MIT binaries, same in-process guarantee.
4. **Screenshots on the other desktop:** not blank. Test runs already disable `CalculateNativeWinOcclusion` and renderer backgrounding, so cloaked windows keep painting; no offscreen fallback needed (documented).
5. qa:ui focus summary now also counts `desktop:moved` lines.

Touched modules: src/shared/testHooks.ts (pure mode/lane/desktop selection), src/main/index.ts (installTestWindowBehaviour, createWindow quiet-start line), src/main/testDesktop.ts (new), scripts/qa-ui/run.mjs (default mode + count), planning/app/checks (window-mode/bringToFront only), docs.

## Commits
See CODEX-LOG line / `Output:` (one commit).

## Tests and checks (real output)
- `node --import ./test/ts-hooks.mjs --test test/testWindowDesktop.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: ok. `npm run build`: ok (`out/main/index.js` contains only the runtime `createRequire(__filename)("koffi")`).
- `npm run lint:boundaries`: pre-existing warnings only. `npm run docs:map`: regenerated.
- In-app check `node planning/app/checks/test-window-desktop.mjs` (mode unset = desktop): `pass: true`, focus log `{ create:quiet 1, reveal:showInactive 2, desktop:moved:2 1 }`, steal 0, shot 180859 bytes, page visibility `visible`, 1366x768 — screenshot `planning/app/shots/test-window-desktop-1366x768.png` (Home screen, fully rendered; I looked at it).
- `npm run qa:ui -- --only=1366x768@100` (desktop mode): `qa:ui: PASS (pass 202, fail 0, untested 5, blocking 0)`; `MM_TEST_WINDOW_MODE=desktop; focus log 12 (suppress 0, steal 0, reveal 6, moved to desktop 3)`. Visual rows compared against baselines, so shots of moved windows are non-blank.
- Full `npm test` (TAP to temp): `# tests 4299 # pass 4295 # fail 1`. The failure is `test/rtEngine.test.ts` "FAIL: audio kept running during the flood (native/audio-service/test/rt_test.cpp:283)", and it also fails alone (1/1 fail, all worker counts, `over 8 blocks`). Not caused by this task (no native code, no file that test uses is touched). Cause (analysis): the flood test sleeps 100 ms and expects >20 audio blocks from a thread that does `sleep_for(500us)` per block; with Windows' default ~15.6 ms sleep granularity only ~8 blocks happen. Previously recorded as load-flaky in docs/FLAKY.md (DAW-E7d). See follow-ups.
- Not run: `MM_TEST_DESKTOP=4` override live (the env-prefixed command form was refused in this session); covered by unit tests.

## Follow-ups / manager items
- **Manager: copy into CURRENT-RULES:** "Never set MM_TEST_WINDOW_MODE=foreground by hand; only the real-input checks listed in docs/TESTING-WINDOWS.md (browser-real-clicks.mjs) use it. Default is `desktop` (lane A → Desktop 2, B → 3, other → 4; MM_TEST_DESKTOP=<n> overrides)."
- **Native test fix (not in this task's Owns):** `rt_test.cpp:283` flood check depends on the OS timer resolution. Suggested fix: wait until `blocks > 20` (bounded, e.g. 2 s) instead of a fixed 100 ms, or `timeBeginPeriod(1)` in the test binary. Needs a native-lane task (Opus/native).
- `planning/app/start.ps1` comment still says `background` default (not an .mjs file, outside Owns); harmless since the app default changed.
- `fix-seamless-handoff.mjs` and `scripts/perf/ux-startup.mjs` set `background` explicitly (still quiet, no desktop move); left as is.

## Dirty paths on entry (not committed)
`planning/app/checks/browser-overlay-probe.mjs`, `ux-home-customize-drag-bg.mjs`, `ux-home-project-card-previews-shots.mjs` were untracked before this task (other work). Their foreground/bringToFront guard edits are in the working tree only, not committed. **Manager:** they were accidentally staged by `git add -f` and unstaging (`git restore --staged`, `git reset`, `git rm --cached`) was refused in this session, so they are still staged (new files) — unstage or commit them with their owning task. Also pre-existing modified shots/fidelity PNGs, CURRENT-RULES.md, DAW-E8b.md: untouched.

## Deviations
- `scripts/qa-ui/run.mjs` (not listed in Owns) changed: default `background` → `desktop` and the moved count, needed for "default when 2+ desktops exist" in qa:ui. `docs/testing/test-window-mode.md` got a one-paragraph pointer to the new doc. `package.json`/`package-lock.json`: koffi devDependency only (npm's unrelated reformatting reverted).
