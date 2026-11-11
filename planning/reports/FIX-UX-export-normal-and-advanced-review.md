# FIX-UX-export-normal-and-advanced-review (3511c1a)

Agent: claude-opus
Result: done

## Journey status
Export journeys (Video, Music Video, Music mix) unchanged in behaviour: same entry points, same ExportRequest / RenderRequest, same presets, same defaults. Layout-only fix round, plus the removal of the duplicate Advanced "Quick choice" (its job is done by Normal's goal cards + Where).

## What and why
Fixes the 4 medium findings of planning/reports/UIREVIEW-UX-export-normal-and-advanced-build.md (manager decisions 2-5):
1. **Switch stays put (decision 2).** `.ui-dialog.export-window` has a fixed block size (Video `min(820px, work area)`, Music `min(640px, work area)`), so the centred window has the same box in Normal and Advanced; the body scrolls, the footer stays. The old harness check measured the switch relative to the dialog, which hid the jump; it now measures window coordinates.
2. **Estimate in the footer (decision 3).** New `ExportEstimateFoot` (ExportEstimate.tsx): one line "≈ size · time · free" + the "Estimate details" disclosure. `ExportEstimatePanel` takes `expanded`: collapsed it renders only disk-space advice and its buttons (they need the user, so they never hide); expanded it shows the summary rows, the sample prompt and the breakdown table. The toolbar chip still opens the window with the details expanded (`useState(!!props.openDetails)`) and scrolls them into view. Normal's summary line gets "≈ size · time" before the encoder via the pure `withEstimate` (src/shared/exportGoals.ts), fed from the shared published estimate.
3. **Advanced top (decision 4).** Advanced starts with the section nav + pane; "Before you export" follows them; the YouTube / Phone / TV quick choice is removed from ExportChecks (only user was the export window; no test or check used it).
4. **Music footer order (decision 5).** Cancel, then the primary "Choose file and render…" rightmost.

Touched modules: renderer export window (ExportSetup, ExportNormal, ExportEstimate, ExportChecks, music/RenderMixDialog, styles.css), shared/exportGoals (new pure `withEstimate`, `SummaryEstimate`). No wire format, settings meaning, preset, default or pipeline change.

## Commits
- b6149eba cp1-4 (code, tests, harness check, help text, MAP)
- cp5 commit: this report, help shots, side-by-sides, review queue file (see git log)

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/exportNormalView.test.tsx test/exportGoals.test.ts test/exportMusicRoute.test.ts test/inspector.test.ts`: tests 40, pass 40, fail 0 (incl. new "summary line carries the estimate (≈ size · time)" and "footer estimate line and window layout rules"; inspector UI-8 preservation unchanged and passing).
- `test/ui/qaUi.test.ts`: 13/13 (raw-control allowlist not exceeded).
- Full `npm test`: tests 3728, pass 3725, fail 0, skipped 3.
- `npm run build`: ok. `npm run docs:map` regenerated (check was stale after the change).

## In-app checks
`planning/hw.ps1 check planning/app/checks/ux-export-normal-advanced.mjs` (all 7 themes): **1366x768 36/36 PASS, 1920x1080 36/36 PASS**, 42 shots each.
- Switch window position Normal = Advanced: Video/Music Video 1366 [1000,49], 1920 [1334,147]; Music 1366 [887,81], 1920 [1164,237].
- Video Normal 1366: Before you export bottom 561 < body bottom 674, body does not scroll.
- Footer: "≈ 1.2 MB · up to 3 s · 50.9 GB free ▸ Estimate details"; summary "MP4 · H.264 + AAC · 1920×1080 · 30 fps · ≈ 1.2 MB · up to 3 s · graphics card".
- Advanced first body element `export-adv`, no "Quick choice", ExportChecks present; Cancel left of primary in all 6 window/view pairs.
Shots: planning/app/shots/ux-export-{video,music,combined}-{normal,advanced}-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1920x1080}.png.
Side-by-sides (recomposed, board left, app right; Read): planning/reports/fidelity/export-normal-video-1920.png, export-advanced-video-1920.png, export-normal-music-1920.png, export-advanced-music-1920.png, export-normal-combined-1920.png.
Help shots refreshed: docs/help/video/images/export-normal.png, export-advanced.png, export-mix-normal.png; help text updated (docs/help/video/export-normal-advanced.md).

## Board | app | fixed
| # | Element | Board | App now | Status |
|---|---|---|---|---|
| 1 | Switch position | same place both views | same window x/y in both views, all 3 windows, both sizes (harness) | fixed |
| 2 | Summary line | … · ≈ MB · about time · encoder | "… 30 fps · ≈ 1.2 MB · up to 3 s · graphics card" | fixed (Video, Music Video) |
| 3 | Estimate | one footer line | "≈ 1.2 MB · up to 3 s · 50.9 GB free ▸ Estimate details" in the footer; Video Normal 1366 fits without scrolling | fixed |
| 4 | Advanced top (Video) | nav + pane under header | nav + pane first; Before you export below; no Quick choice | fixed |
| 5 | Footer order | primary right | Music: Cancel · Choose file and render… (primary right) | fixed |
| L | Close X | in header row | small X top-right corner above the row | not changed (low; polish) |
| L | Advanced Format and encoder | 3×2 selects | radio list + Quality select | not changed (low; polish) |
| L | Music Advanced tech summary | yes | no | not changed (low; polish) |
| — | Music size/time estimate | "≈ 48 MB · about 20 s · 61 GB free" | footer shows mix summary only | MISSING: the audio engine has no estimate service; not faked (Codex decision) |
| — | "Add to queue", title "Export · <project>" | yes | no / "Export video" | manager decision 1 |

## Codex decisions
- Fixed height rather than top anchoring: also keeps the footer in place between views; body scrolls on short windows.
- Expanded estimate shows the summary rows and the breakdown in one place (the separate inner "Estimate details" toggle moved to the footer).
- Removed `ExportChecks`' `quickChoice`/`onRender` props entirely (dead after the removal) rather than passing `false`.

## Follow-ups
- planning/queue/3511c1b-UIREVIEW-FIX-UX-export-normal-and-advanced-review.md (last review; remaining low items go to queue-hold polish per the review-loop cap).
- Manager: delete planning/queue-hold/UIREVIEW-UX-export-normal-and-advanced-build-waiting.md if still present (listed by the previous review).

## Deviations
Checkpoints 1-4 were committed together in one commit (one coherent change across the same files) instead of four.
