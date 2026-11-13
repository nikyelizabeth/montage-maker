# UIREVIEW-DAW-E10-fix — last review round (cap) for FIX-DAW-E10-review

Agent: claude-opus · Result: done · Verdict: **FAIL** (0 high, 1 medium, 4 low) · 2026-11-12

Independent review of commit 4b328a3f (FIX-DAW-E10-review) against planning/reports/UIREVIEW-DAW-E10.md (M1–M3, L1–L7). No product code changed. The review-loop cap is reached, so the remaining findings go to ONE hold file (`planning/queue-hold/35851c-FIX-DAW-E10-polish.md`), not to planning/queue.

## Journey status
Vocal journey (Vocal recording template → takes → comp → change a region's take with the keyboard → Ctrl K "Pitch correction…" → apply) works end to end with mouse and keyboard. All three medium findings from the first review are fixed. One new **layout regression**: in the Takes panel, Clear comp, the Crossfade field and Curve were moved onto their own row under the region rows, so they are cut off at both 1366x768 and 1440x900 and need a scroll (medium, see N1). Nothing broke; it is a visibility issue.

## Evidence
- Read: planning/reports/FIX-DAW-E10-review.md, planning/reports/UIREVIEW-DAW-E10.md, the applicable rules in planning/CURRENT-RULES.md (hint lines, Ctrl K registry, all-themes gate, review-loop cap).
- I ran the check myself (not only the fixer's run): `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs` → `"pass": true`. Verbatim key output:
  - M1: `"focusAfterDown1": "comp-region-trk-1-0"`, `"afterDown1": ["tk3","tk2"]`, `"focusAfterDown2": "comp-region-trk-1-0"`, `"afterDown2": ["tk1","tk2"]`, `"focusAfterDelete": "comp-region-trk-1-0"`, `"afterDelete": ["tk1"]`, `"m1": true`
  - M2: `"vocalStrips": ["","Lead vocal","Harmony vocal","Backing track","Master","",""]`, `"takesNoticeOnEmptyVocal": false`, `"vocalTakesHeading": ["Lead vocal takes"]`, `"m2": true`
  - M3: `"cmdTune": {"found": true, "text": "Pitch correction…Edit", "enabled": true, "groupOpen": true, "focus": "insp-clip-tune-scale"}`, `"m3": true`
  - L1: `"take-tk1:1:600:color(srgb 1 0.309804 0.603922 / 0.18):Use take 1 in the comp (in comp)"`, `"take-tk3:0:400:rgba(0, 0, 0, 0):Use take 3 in the comp"`
  - L2/L3: `"tuneLimitLineGone": true`, `"tuneSpeedTitle": "0 = slow and natural · 100 = instant"`, `"tuneNames": ["Scale","Key","Amount (%)","Retune speed","Apply pitch correction","Remove correction"]`
  - L4: `"regionAlign": [[205,322,414],[205,322,414]]`, `"regionAligned": true`
  - **N1:** `"takesInView": {... "comp-region-next-trk-1-0": true, "comp-region-remove-trk-1-1": true, "[data-testid=\"comp-clear-trk-1\"]": false, "[data-testid=\"comp-fade-trk-1\"]": false}` (1366x768; the first review had Clear comp and Crossfade in view)
  - Must-not-regress: `"stretchNames": ["Stretch (× length)","Pitch (semitones)","Quality","Apply stretch","Remove stretch","Add marker"]`, `"takesNamesUnique": true` (14 names), tune group 6 unique names.
- L6: `docs/help/music/take-lanes.md:41` `![Pitch correction group in the Clip Inspector](images/pitch-correction.png)`; the file exists.
- Shots read (all 31): `planning/app/shots/fix-e10-takes-<theme>-{1366x768,1440x900}.png` and `fix-e10-tune-<theme>-{1366x768,1440x900}.png` for mirage, studio, hardware, light, gray, pink, hc; `fix-e10-takes-focus-mirage-1366x768.png`, `fix-e10-newmusic-vocal-mirage-1366x768.png`, `fix-e10-vocal-project-mirage-1366x768.png`. Compared with `uirev-e10-takes-mirage-1366x768.png` from the first review.

## Verification of the first review's findings
| # | Finding | Status | Evidence |
|---|---|---|---|
| M1 | Focus lost after Up/Down / Delete | **fixed** | focus stays on `comp-region-trk-1-0` after two ArrowDowns and after Delete; focus shot shows the 2 px ring on Region 1 |
| M2 | Template names / empty comp track / "takes takes" | **fixed** | strips "Lead v…", "Harmo…", "Backin…" distinct; headers "Lead vocal", "Harmony vocal…", "Backing track a…"; heading "Lead vocal takes" |
| M3 | No Ctrl K for Pitch correction | **fixed** | "Pitch correction…  Edit" found, enabled, opens the group and focuses Scale |
| L1 | Used takes not marked | fixed | accent-soft fill + accent border + 600 weight + "· in comp"; readable in all 7 themes |
| L2 | Permanent limit line | fixed | line gone; tooltip on the group |
| L3 | Long Speed label | fixed | "Retune speed" + title |
| L4 | Ragged region columns | fixed | 205/322/414 for both rows |
| L5 | Summary needs scroll | unchanged (accepted) | — |
| L6 | Help image | fixed | take-lanes.md:41 + file |
| L7 | Takes notice on empty project | fixed | not shown on the new Vocal recording project; shown once takes exist |

## Difference table (no board; compared with the first-review shots and the neighbouring groups)
| # | Element | Expectation | App | Difference | Severity |
|---|---|---|---|---|---|
| N1 | Takes panel: Clear comp, Crossfade (samples), Curve | Stay visible next to the comp regions as before the fix (task Must-not-regress: "Takes panel Use/Clear comp/Crossfade") | `.take-regions` now has `width: 100%` (src/renderer/src/styles.css:746), so the region grid takes the whole row and Clear comp/Crossfade/Curve wrap to a new row at the panel's bottom edge: Clear comp half cut off, Crossfade and Curve inputs hidden, at **both** 1366x768 and 1440x900, all 7 themes. Check: `comp-clear` and `comp-fade` in view = false | Main comp actions need a scroll that they did not need before; regression introduced by the L4 fix | **medium** |
| N2 | Takes panel on a new Vocal recording project (no takes) | Empty state says what to do next | Only a disabled "Clear comp", Crossfade 0 and Curve; no "Record on Lead vocal to create takes" line | Next step not obvious in an empty panel (short empty-state text is allowed; it is not a permanent hint) | low |
| N3 | Takes panel scope | Harmony vocal is also a take-lane track | Panel shows only "Lead vocal takes"; how to see Harmony vocal's takes is not visible (presumably follows the selected track) | Unclear which track's takes are shown; heading should follow the selected track and say so in its tooltip/help | low |
| N4 | "Earlier recording passes are saved as take lanes…" notice | Hint lines hide after first use (owner rule 2026-11-08 02:29) | Now hidden without takes (L7 fixed), but still permanent whenever takes exist | Make it dismissible/first-use only (remember per profile) | low |
| N5 | 1440x900 bottom area | Panel uses the free height | Takes panel is ~200 px tall while ~90 px under the editor tab bar (y≈775–860) stays empty | Pre-existing dock sizing; with N1 fixed it matters less | low |

All 7 themes at both sizes: text, the used-take highlight, focus ring, disabled "Remove correction"/"Apply stretch", and the Pitch correction labels are readable; no invisible control. Light theme: the "audio" badge on the selected pink track header is low-contrast (pre-existing, not E10).

## UX table
| Check | Result |
|---|---|
| Duplicate controls | None new. Ctrl K "Pitch correction…" and Edit › Music clip entry are two access points to one registry command (`music.clipTune`) — allowed. |
| Look-alike buttons | OK: "Use" on used takes now reads "(in comp)" in the accessible name; Remove region / Clear comp / Remove correction distinct. |
| Priority tiers | N1: Clear comp + Crossfade (secondary comp controls) dropped below the fold — wrong tier placement by layout, not by design. |
| Unclear labels | Fixed (Retune speed, Lead vocal takes). N3 heading scope. |
| Command registry / Ctrl K | OK: `music.clipTune` registered with menu entry and inventory. |
| Next step obvious | Comping: yes. Empty Vocal project Takes panel: N2. |
| 1366x768 | N1. Pitch correction group fully in view (`tuneInView` all true). |
| Keyboard and focus | Fixed (M1): repeated Up/Down and Delete keep focus. |
| Accessible names unique | Yes (14 takes-panel names, 6 tune names, 6 stretch names). |

## Follow-ups
- Review-loop cap reached: no new task in planning/queue. Remaining findings N1–N5 written to `planning/queue-hold/35851c-FIX-DAW-E10-polish.md` (manager re-queues).
- Not changed: product code, SIGNOFF.md, baselines.
- Dirty paths found on entry (not mine, not committed): planning/CODEX-TASK.md history, planning/CURRENT-RULES.md, planning/app/shots/* (several), planning/design/UX-ORGANISATION-MAP.md, deleted planning/queue/* files — left as they were.
