# UI QA gate (`npm run qa:ui`)

Release gate (planning/CURRENT-RULES.md, UI/UX excellence): critical/high failures block a release.

## Commands

| Command | What it runs |
|---|---|
| `npm run qa:ui` | Static stages (design-token lint, control ratchet, inventory, shortcut reachability) plus the app harness, **pr** matrix. |
| `npm run qa:ui -- --static` | Static stages only (harness reported "untested"). |
| `npm run qa:ui -- --matrix=nightly` | **Nightly matrix**: 8 themes (mirage, studio, hardware, light, gray, pink, hc, hc-light) x 3 sizes (1366x768, 1920x1080, 3440x1440) x 2 scales (100%, 150%). |
| `npm run qa:ui -- --update-baselines` | Rewrite `test/ui/baselines/*.png` after reviewing intended visual changes. Commit them. |

The harness itself: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qa-ui-harness.mjs --matrix=pr|nightly|smoke`.

There is no scheduler in this repository. To run the nightly matrix, call the nightly command above from the machine's task scheduler (or the agent runner) once a day; it takes much longer than the pr matrix (about 4x the pr cells). Nightly baselines for the extra themes and the 3440x1440 size do not exist until the first `--matrix=nightly --update-baselines` run is reviewed and committed; until then those cells report "no baseline" (medium).

## Surfaces driven

Home (command `file.home`), Montage, Music and Combined studios (`MM_FLAG_MUSIC_STUDIO=1`), Library, Convert, Split/Trim, Jobs, Browser, Command Search (Ctrl+Shift+P), Preferences, Profile, Media Player, and the component gallery. Login, Live, Capture, Image and Documents have no command, window or flag in the current build and are reported "untested: not present"; a release that adds one must add its driver to `planning/app/checks/qa-ui-harness.mjs`.
