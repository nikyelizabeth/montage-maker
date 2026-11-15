## STATE (updated 2026-11-15 by claude-opus)
Last commit: a0292c56f FIX-R12b-stems-midi-review cp1 (cp2 commit pending)
Done: cp1 (H1 goal pick clears also, L1 kbps; 24/24 tests), cp2 (M1 dimmed disabled boxes, M2 titles; build ok, hw check r12b-stems-midi passAll true)
Next action: cp3 - read re-shot images, difference table in planning/reports/FIX-R12b-stems-midi-review.md, help export-wav.md sentence, full npm test + build, report/log/status done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Overlap-ok: yes (manager 2026-11-15)
Model: opus
Agents: claude-opus
Id: FIX-R12b-stems-midi-review
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-stems-midi
Owns: src/renderer/src/components/music/RenderMixDialog.tsx, src/renderer/src/styles.css (render-mix-* rules only), src/shared/exportGoals.ts (mix choice helpers only), docs/help/music/export-wav.md, docs/help/music/images/export-*.png, planning/app/checks/r12b-stems-midi.mjs, planning/reports/FIX-R12b-stems-midi-review.md
Must-not-touch: native/, src/main/, other studios' export code, any baseline, planning/reports/fidelity/SIGNOFF.md, stable checkout/data
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/exportGoals.test.ts (and the test file that covers mixAlsoFormats/mixSummary if different; add a small case there â€” Owns extension for that one test file is allowed)
Patent: none known

# Goal
Fix the findings of planning/reports/UIREVIEW-R12b-stems-midi.md (Music "Mix as audio file", "Also save as").

## Findings to fix
- **H1 (high)** Normal view cannot leave "Custom settings" while extra formats are ticked: `audioRecipeChoices` (src/shared/exportGoals.ts) keeps `also`, and `recognizeAudioGoal` returns null whenever extras exist. Goal cards and "Reset to recommended" appear dead; hidden extras keep rendering. Evidence: shot `planning/app/shots/r12b-stems-midi-review-normal-after-goal-mirage-1366x768.png`, probe `normalAfterGoal/normalAfterReset` custom=true.
- **M1 (medium)** Disabled "Also save as" boxes (cap of 3 reached; MP3 above 48 kHz) look identical to enabled ones in Mirage/Studio/Hardware/Gray/Pink/HC, label never dimmed (Light: only the box border fades). Shots `r12b-stems-midi-review-cap-{mirage,light,hc}-1366x768.png`.
- **M2 (medium)** No reason at the disabled boxes at the cap (title empty); only the legend says "(up to 3)".
- **L1 (low)** Footer/Normal summary say "MP3 192 kb/s" while the control and Activity say "192 kbps": use one unit (kbps, the existing wording) in `mixSummary`.
- L2â€“L4: no change required (manager decision / existing pattern / cosmetic).

## Manager decisions (made by the reviewer, safest option)
- H1: a goal pick (and Reset) gives exactly that goal's recipe: it CLEARS the extra formats (`also: []`). Extras stay an Advanced-only choice; no Normal control for them. Keep `recognizeAudioGoal` returning null when extras exist (they are Custom). Data is not lost: only a dialog choice is reset by an explicit user action.
- M1: disabled checkbox = dimmed box and label using the shared Checkbox/disabled tokens (fix in the shared component's disabled style only if it is missing there, else in render-mix-* rules); must be visible in all 7 themes incl. HC (HC: keep text contrast >= 4.5:1, show disabled with a dashed/dimmed box border, not only colour).
- M2: when the cap is reached, the disabled boxes get `title="Up to 3 extra formats. Untick one to choose another."` (MP3 above 48 kHz keeps its label suffix and gets `title="MP3 is written at 48 kHz or lower."`). No extra inline text line (help-text rule).

## Checkpoints
1. H1 + L1 in src/shared/exportGoals.ts (+ unit test: a goal pick on choices with `also` gives `also: []` and is recognised as that goal; summary uses "kbps"). Update any test/harness expectation that pinned "kb/s" (r12b-stems-midi.mjs `summary` criterion). Done when: typecheck clean + the exportGoals test file passes (quote counts).
2. M1 + M2 in RenderMixDialog.tsx / styles. Done when: `npm run build` then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-stems-midi.mjs` passAll true, with the probe showing `normalAfterGoal.custom === false` (add it to the pass criteria), disabled boxes have the titles, and the review shots re-taken.
3. Read the re-shot images yourself (review-cap mirage/light/hc, review-normal-after-goal, also-mirage, also-hc) and compare with the previous shots; difference table in planning/reports/FIX-R12b-stems-midi-review.md. Update docs/help/music/export-wav.md "Several formats at once" (one sentence: choosing a goal in Normal clears the extra formats). Full `npm test` (CSS change rule) + build before the last commit.

Commit rule: one commit per checkpoint, subject ends with `(<Agent>)`. Per the review-loop cap, NO second UIREVIEW follows unless a blocking/major defect remains; self-review in the report.

## Platform fit
Reuses: shared Checkbox, Dialog, export-window family, exportGoals helpers. Registers: nothing new. Specialised: Music mix choices only. New shared pattern: no.
