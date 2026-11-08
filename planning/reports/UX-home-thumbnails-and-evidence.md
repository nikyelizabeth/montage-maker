# UX-home-thumbnails-and-evidence

Agent: claude
Result: partial (follow-up: planning/queue/3444bbbbbb-UX-home-fidelity-leftovers.md)

## Journey status
Home -> recent project cards now show real thumbnails; hover/focus row opens, reveals or removes from recents. No journey regressed (uiReachability 4/4).

## Commits (develop, all `(Claude)`)
- 1f2f5111 fixture:demo writes real covers into `<profile>/thumbs/custom-project-<sha1>.jpg` (same store/name as src/main/covers.ts; plain, fixture profile has no encryption; frame grabbed with ffmpeg from generated gradient video). No product code touched, protected projects unaffected.
- 1e9894e8 hover/focus action row: Open + "more" menu (Reveal in folder, Remove from recents). Rename omitted: `project:rename` only works on the open project. Duplicate omitted: backing feature not built yet. test/hubRecentActions.test.ts 3/3.
- Uncommitted-at-report time then committed together: name stem fix (`.montage.json` no longer shows ".montage"), badge "Montage project" (was "JSON project"), single card frame, actions centred on the thumbnail as in HomeV2, scripts/compose-fidelity.mjs (`npm run fidelity:compose`), check ux-home-fidelity-sizes.mjs.

## Evidence (real output)
```
ux-home-fidelity-shot:  PASS metrics {"w":1440,"h":900,"sw":1440,"cards":8,"blank":0}  + mirage/light/hc shots
ux-home-fidelity-sizes: PASS metrics 1366x768 {"w":1366,"h":768,"sw":1366,"cards":8,"blank":0}
                        PASS hover actions {"shown":true,"open":true,"more":true}
                        PASS metrics 2560x1440 {"w":2560,"h":1392,"sw":2560,"cards":8,"blank":0}
                        PASS metrics 3440x1440 {"w":3440,"h":1392,"sw":3440,"cards":8,"blank":0}
                        PASS metrics 150% {"w":1440,"h":900,"sw":1550,"cards":8,"blank":0}
```
Shots: planning/app/shots/fixtures/home-fidelity-{mirage,light,hc,1366,2560,3440,150,hover}.png. Side-by-side: planning/reports/fidelity/home.png (HomeV2 left, app right).
150% is CSS zoom 1.5 at 1440x900 (emulation); `sw` 1550 > 1440 there is the zoomed scroll width, a horizontal scrollbar is visible: treat as a finding for a true-DPI run.
`npm run typecheck`: clean. `npm run build`: ok.

Full test run (node --test, all test/*.test.ts, tsx, ui): 2 failures, both from earlier 1.6.8 UX commits, not this task:
- `committed tokens.css equals the generated tokens` (designTokens.test.ts): tokens.css has `--font-family-script`, src/shared/designTokens.ts does not (from 6e17db50).
- `raw-value lint: ui.css uses tokens only` (uiLibrary.test.ts): raw px in the Playhead rules of ui.css (from e3c038b4).
Both are outside this task's Owns; fix queued as checkpoint 1 of the follow-up.

## Per-item checklist (Home, HomeV2.png)
- Menu row: PASS. Top bar lockup/tabs/search/Customize/avatar: PASS (Documents tab MISSING: backing feature not built yet).
- Customize bar: PASS (existing). Greeting + clock: PASS.
- Continue card with real preview: MISSING in the evidence (fixture shot has no open project) - follow-up CP3.
- CREATE row: PASS for built studios (Live/Image/Document hidden until built).
- Recent cards: real cover thumbnail PASS; star PASS; name PASS; sort + Favourites PASS; hover Open + ⋯ PASS; Duplicate MISSING: backing feature not built yet; kind badge (Music/Combined/Video) and "type · time" line MISSING - follow-up CP2.
- Right sidebar: Jobs PASS, What's new PASS, Library PASS (no usage figure); Templates MISSING: backing feature not built yet; collapsible sections and "+ Add section" MISSING - follow-up.
- Status strip: PASS. Watermark: PASS.
- Light and High contrast shots: taken; reviewed as readable at the metrics level only (no manager review yet).

Codex decision: protected-profile projects get no generated covers (fixture only writes plain covers into a throwaway profile).
