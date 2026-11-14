# UIREVIEW-DAW-E10 — comp regions, pitch correction, Vocal recording template

Agent: claude-opus · Result: done · Verdict: **FAIL** (0 high, 3 medium, 7 low) · 2026-11-12

Independent review; I did not build DAW-E10. No product code changed.

## Journey status
Vocal journey (takes → comp → change one region's take → pitch-correct the clip) works end to end in the app with the mouse. Keyboard comping breaks after the first arrow press (M1). No regression of earlier stages seen.

## Evidence
- Builder: planning/reports/DAW-E10.md, planning/app/shots/daw-e10-comp.png (1920x1080), docs/help/music/images/comp-regions.png — read.
- New review check `planning/app/checks/uireview-daw-e10.mjs` (a copy of daw-e10-comp.mjs plus the vocal template, the Pitch correction group, 7 themes x 2 sizes, focus, accessible names, Ctrl K). Command: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e10.mjs` → `"pass": true` (second run; the first run stopped at the Pitch correction step because my check did not open the Inspector's Clip section — a check bug, fixed).
- Key output (verbatim): `"afterPicks": ["tk1","tk2"]`, `"afterDown": ["tk3","tk2"]`, **`"focusAfterDown": "BODY"`**, `"takesNamesUnique": true`, `"regionFocus": {"focused": true, "visible": true, "outline": "solid 2px rgb(255, 143, 192)"}`, `"tuneInView"`: Scale, Speed, Apply, Remove, limit note all `true` at 1366x768, `"tuneNames": ["Scale","Key","Amount (%)","Speed (0 slow · 100 instant)","Apply pitch correction","Remove correction"]`, **`"cmdSearch": {"pitch correction": ["No matching command"], ...}`**, `"vocalTracks": ["Lead vocal takes","Lead vocal comp","Backing"]`, `"takeUsed": ["take-tk1:1:400:rgba(0, 0, 0, 0)", "take-tk2:1:400:...", "take-tk3:0:400:..."]`.
- Shots read (all 32): `planning/app/shots/uirev-e10-takes-<theme>-{1366x768,1440x900}.png` and `uirev-e10-tune-<theme>-{1366x768,1440x900}.png` for mirage, studio, hardware, light, gray, pink, hc; `uirev-e10-takes-focus-mirage-1366x768.png`, `uirev-e10-newmusic-vocal-mirage-1366x768.png`, `uirev-e10-vocal-project-mirage-1366x768.png`.

## Difference table (no board: compared with the neighbouring Stretch & pitch group and Takes panel)
| # | Element | Expectation | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Comp region row, Up/Down keys | Focus stays on the region so Up/Down can be pressed again (the row's aria-label promises it) | After one ArrowDown the take changes and focus goes to `BODY` (row re-mounts: React key `${takeId}-${start}` changes) | Keyboard comping only works one press at a time; Delete also drops focus to the page | **medium** |
| M2 | Vocal recording template tracks | Distinct names; template matches the comp model (a track's comp plays on that track) | "Lead vocal takes" and "Lead vocal comp" both truncate to **"Lead v…"** in the mixer strips and "Lead vocal com…/takes…" in headers; the second track has its own empty take lane but nothing ever puts the comp there (the comp plays on the takes track) | Indistinguishable strips; a "comp track" that stays empty misleads; Takes heading reads "Lead vocal takes takes" | **medium** |
| M3 | Ctrl K access to Pitch correction | Same as the sibling group: "Stretch and pitch…" (music.clipStretch) focuses its first field | Search "pitch correction" → "No matching command" | Group cannot be reached from Ctrl K (UI directive: register through the command registry) | **medium** |
| L1 | Take rows | Used takes visibly marked | `data-used` set but no style difference (weight 400, transparent bg for used and unused) | Which takes are in the comp is only readable in the region list | low |
| L2 | Pitch correction limit note | No permanent explanation lines (owner rule 2026-11-08 02:29) | "One voice or instrument at a time; formant preservation is not available." always shown under the row; Stretch & pitch has no such line | Move to the group "?"/tooltip and help | low |
| L3 | Speed field label | Short label like neighbours | "Speed (0 slow · 100 instant)" is the longest label in the inspector; default 100 = instant (hard tune) | Label "Retune speed" + tooltip "0 = slow and natural · 100 = instant"; keep defaults (behaviour unchanged) | low |
| L4 | Region rows layout | Buttons in aligned columns | Region 2 buttons start ~6 px right of Region 1 (label width differs) at both sizes | Ragged columns (same class as E9b marker-row misalignment) | low |
| L5 | Takes panel at 1366x768 | Main comp controls + summary visible | Next/Remove/Clear/Crossfade visible; Curve and the "2 comp region(s) …" summary need a scroll; arrangement shows 2 of 3 tracks while the panel is open | Acceptable at 1366x768; 1440x900 shows Curve but still not the summary | low |
| L6 | Help: Pitch correction | Real screenshot of the group (HD-1) | docs/help/music/take-lanes.md "Pitch correction" section has no image | Add one from the review/fix check shot | low |
| L7 | "Earlier recording passes are saved as take lanes…" notice | Hint lines hidden after first use / behind "?" | Shows permanently on a brand-new Vocal recording project with no takes (template creates empty take lanes) | Pre-existing notice, newly triggered by the template; hide while no take exists | low |

All 7 themes: text, buttons, disabled "Remove correction", focus ring (2 px pink outline) and the Takes panel are readable at both sizes; no clipped or invisible control. Studio and Hardware render almost identically to Mirage in this view (theme switch by data attributes, same as the E9 check) — not an E10 issue.

## UX table
| Check | Result |
|---|---|
| Duplicate controls | None. Previous/Next take buttons and Up/Down keys run the same `pickTakeCommand`; Use (whole take) vs region step are different scopes. |
| Look-alike buttons | OK: "Remove region", "Clear comp", "Remove correction", "Remove stretch" have different words and unique accessible names; tooltips say what stays ("stretch and pitch settings stay"). Clear comp sits apart from the region rows. |
| Priority tiers | OK: pitch correction is Secondary (Inspector group, open for audio clips); comp regions contextual in the Takes panel. |
| Unclear labels | L3 (Speed); M2 "Lead vocal takes takes". "Amount (%)" fine. Apply pitch correction enabled only after a change (Scale → Major enabled it; Remove disabled with no correction) — clear. |
| Command registry / Ctrl K | M3 for pitch correction (needed: sibling has one). Comp region step/remove: **not needed now** — contextual list with keyboard access; a later "Next take at playhead" command can come with the comp-lane drawing work. |
| Next step obvious | Yes for comping (Use → regions appear with actions) and tuning (Apply enabled after a change). Vocal template: no — see M2. |
| 1366x768 | Usable: all Pitch correction controls and the main region actions are in view without scrolling (tuneInView/takesInView all true); L5. |
| Keyboard and focus | Region rows are tab stops with a visible focus ring; M1 breaks repeated presses. |
| Accessible names unique | Yes: takes panel 14 names, all unique; tune group 6 unique names. |

## Follow-ups
- Fix task queued: `planning/queue/35851a-FIX-DAW-E10-review.md` (M1–M3 + L1–L7), then `planning/queue/35851b-UIREVIEW-DAW-E10-fix.md` (last round under the review-loop cap; anything new goes to queue-hold).
- Not changed: product code, SIGNOFF.md, baselines.
