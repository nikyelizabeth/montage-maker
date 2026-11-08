Task: T31-inapp-checks-preview-fit-and-zoom · Result: partial (most checks run and pass; window-size matrix and media-dependent checks could not be run)

Changes: none to app code. New harness/check files only (untracked, not committed): `planning/app/checks/t31-*.js`, `planning/app/t31-matrix.mjs` (unused, see below), screenshots `planning/app/shots/t31-*.png`.
Commits: none (no bugs found, so no fix commit). `test/hdrSpike.test.ts` left alone.
Checks: no source changes, so typecheck/test not re-run; `npm run build` OK (Electron present, test instance started).

Deviations / open questions:
- Window sizes 1920x1080 / 2560x1440 / 1280x720 NOT run. Resizing needs a CDP call (`Emulation.setDeviceMetricsOverride`); `cdp.mjs` only does Runtime.evaluate + screenshot. My extra script `planning/app/t31-matrix.mjs` (does exactly that) was refused by the unattended permission mode (`node planning/app/t31-matrix.mjs`). Suggest: add resize support to `cdp.mjs` (e.g. an optional `WxH` argument) or allow that script, then rerun the matrix.
- Fit was checked only at the test window's 1424x861.
- The test project is empty (no media; no way to add files unattended), so panel click, framing and layout editor landing checks were not possible.
- Minor cosmetic observation: after `-` / Ctrl+wheel-out from 40% the readout shows "32%" with a 614x346 stage (slightly smaller than Fit 32% = 621x349) instead of snapping to "Fit". Not a layout bug; planner may want stepZoom to snap to Fit when the next step is at/under fit.

In-app checks (1424x861 window, empty project):
- Fit, stage fully inside scroll container, no scrollbars, transport inside window, correct aspect ratio: 1920x1080 PASS, 1080x1920 PASS, 1080x1080 PASS, 5120x1440 PASS, 3440x1440 PASS (`t31-fit-1424x861-last.png`, `t31-fit-1424x861-ultrawide.png`)
- Zoom buttons 100% / in / out / readout click returns to Fit: PASS (`t31-zoom.png`); 50% not hit exactly (steps 100%,125%,80%), 200% not hit exactly (156%), behaviour correct.
- Keys `+` `-` `0`: PASS. Ctrl+wheel zoom at pointer (scroll offsets shift toward pointer) in/out: PASS.
- Middle-button drag pan (scroll 120,60 for a 120,60 drag) PASS; Space+drag pan PASS.
- Focus mode on/off via button: PASS, Fit recomputed (69%), stage inside view (`t31-focus.png`).
- Esc to leave focus: INCONCLUSIVE (synthetic KeyboardEvent did not exit focus; the real handler may need real key events/target).
- Add text here at 156% zoom with scrolled view: INCONCLUSIVE (synthetic pointer events left the app in "adding" mode; no text added) (`t31-addtext2.png`).
- Full screen: NOT RUN (needs a real user gesture).

Manual checks needed: the three window sizes (1920x1080, 2560x1440, 1280x720) x projects; panel click, framing and layout-editor landing at 50% / Fit / 200% with real media; Add text here while zoomed; Esc to leave focus; full screen; reset to Fit on project change.
