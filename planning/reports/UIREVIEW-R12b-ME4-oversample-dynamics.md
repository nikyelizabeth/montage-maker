# UIREVIEW-R12b-ME4-oversample-dynamics — compressor / limiter Oversampling choice

Agent: claude-opus
Result: done
Verdict: **FAIL** (2 medium, 4 low). Fix task queued: planning/queue/3713b11a-FIX-R12b-ME4-oversample-dynamics-review.md

## Journey status
Music mix/master journey: no stage regressed in the shots. The new choice is reachable, readable and stores its value. It fails review on discoverability of its cost (latency/CPU) and on missing all-themes evidence, not on function.

## What I reviewed
- Shots, each Read as an image: planning/app/shots/me4-os-compressor-mirage-1366x768.png, me4-os-compressor-light-1366x768.png, me4-os-limiter-mirage-1366x768.png, me4-os-limiter-light-1366x768.png.
- Code (read only): src/shared/audioInserts.ts (`oversampleParam`, line 77), src/renderer/src/components/music/fx/InsertEditor.tsx (segmented branch, lines 155-163), src/renderer/src/ui/Tabs.tsx (`SegmentedControl` / `Tabs`, `TabItem.title`).
- Builder report planning/reports/R12b-ME4-oversample-dynamics.md.
- No dedicated board exists; judged against the Saturation's Oversampling (same `oversampleParam` + same segmented branch), the other insert editors' choices (Detector, Key input, Stereo mode, Peak mode), docs/spec/ux-guidelines.md and the owner rules in CURRENT-RULES (help text out of the way, all-themes gate, priority tiers).
- I did not run new harness shots (see finding 2: the fix task re-shoots).

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Oversampling tooltip / cost cue | User learns that 2x-8x adds latency and CPU without opening help: per-option tooltip (owner rule: tooltips / "?" instead of paragraphs) | Plain "1x 2x 4x 8x" pills, no `title` on any item; the segmented branch in InsertEditor passes no tooltip (Key source and the A/B and Reset buttons do have one). Only docs/help/music/effects.md explains the cost | Cost of the choice invisible in the editor; a user picking 8x on many tracks gets latency/CPU with no hint. Same gap on the Saturation's choice (shared param) | medium |
| 2 | All-themes evidence | Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (+1440x900 for the scroll question) | Only Mirage and Light at 1366x768 | 5 themes unverified; the selected pill (pink fill) vs unselected on Gray/Pink/HC not shown | medium |
| 3 | Compressor: placement at 1366x768 | Rare/advanced choice may sit below the fold, but its row should read as part of the grid | Oversampling is the last row, reached by scrolling inside the dialog; in the shot the Dry/wet knob sits orphaned right of it with its value cut by the scroll edge | Acceptable for a 1x-default advanced choice (priority tier fine: next to Stereo mode / Peak mode, after the primary knobs). Layout reads a bit ragged (Dry/wet floats beside a segmented control) | low |
| 4 | Compressor: empty right column | Grid fills the width | Large empty area right of the transfer curve and below Key source; the scroll could be avoided at 1366x768 if Stereo mode / Oversampling flowed into that column | Pre-existing generic grid layout, not introduced by this task | low |
| 5 | Limiter layout | Consistent with other editors | Ceiling / Release / Input gain knobs, Peak mode pills right, Oversampling below the knobs with Dry/wet beside it; fits without scrolling to the control | Matches the Saturation pattern; fine | low (no action) |
| 6 | Segmented a11y ids | Unique ids | `Tabs` gives each pill `id="ui-tab-<value>"`; in one editor Detector RMS, Stereo "Mid only", Key input and Oversampling "1x" all become `ui-tab-1` (and `ui-tab-2`, etc.) | Duplicate DOM ids (shared component, pre-existing; this change adds more). Nothing references them today, so no visible effect | low (polish backlog, src/renderer/src/ui is outside the fix's Owns) |

Readability in the two shot themes: labels, values and the selected factor (8x / 4x pink fill, white text) are readable in Mirage and Light; nothing clipped horizontally; editor stays inside the dialog; dialog inside the work area.

## UX table
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | None. One Oversampling choice per editor, one param key; no second control elsewhere | ok |
| Look-alike, different behaviour | Same pills as Saturation's Oversampling and behaves the same (factor, PDC latency, not automatable). Compressor/limiter default 1x vs Saturation 2x is a documented, sound-preserving difference | ok |
| Priority tier | Advanced. Placed last, after Stereo mode / Peak mode, which is the right neighbourhood; no Advanced tier exists in the insert editor (builder note) so the grid position is the tier | ok |
| Labels / tooltip | "Oversampling" and "1x..8x" are standard terms, but no tooltip explains latency/CPU (finding 1) | medium |
| 1366x768 usability | Compressor needs an inner scroll to reach it (finding 3); limiter does not | low |
| Keyboard / focus | `Tabs` roving focus: one tab stop, Left/Right/Home/End move and select (code read). Focus ring not shown in any shot | untested visually -> fix task shoots it |
| Help text out of the way | No explanation paragraph added to the editor | ok |
| All 7 themes | 2 of 7 shot (finding 2) | medium |

## Commits
See CODEX-LOG line for this task (report + fix task + task status).

## Follow-ups
- planning/queue/3713b11a-FIX-R12b-ME4-oversample-dynamics-review.md (findings 1-3). Review-loop cap: no second UIREVIEW queued.
- Finding 6 (duplicate `ui-tab-*` ids in shared Tabs) and finding 4 (compressor grid column use): minor polish backlog, not queued as tasks (outside the fix's Owns).

## Manager
SIGNOFF line is the manager's; not written here.

## Re-promotion note (2026-11-20, Agent: claude-opus)
Task re-promoted after completion. Review commit 3410525ea is on HEAD (`git merge-base --is-ancestor` exit 0); the fix task 3713b11a was done 2026-11-16 (CODEX-LOG: per-factor tooltips, 7 themes x 2 sizes + focus shots). Not reviewed again (review-loop cap: no second UIREVIEW). No product change. Result: done.
