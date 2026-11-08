## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (CP1-3 shared Dialog icon, header x, accent line, footer strip, details slot)
Done: CP1, CP2, CP3 (a11yKeyboard 8/8 pass, typecheck clean, design:check OK)
Next action: CP4 fidelity side-by-sides + qa:ui dialog pages + baselines, then CP5 full npm test/build and report.
Failing: none
Files in progress (uncommitted): none (planning screenshots are pre-existing dirt)

# Task

Status: done
Model: sonnet
Id: FIX-shared-dialog-fidelity
Release: 1.6.8
Lane: A
Size: medium
Depends: REVIEW-1.6.8b (CP3 findings D1-D4)
Owns: src/renderer/src/ui/Dialog.tsx, src/renderer/src/ui/ui.css (dialog block only), src/renderer/src/ui/Gallery.tsx, tests for Dialog, planning/reports, planning/designs (fidelity side-by-sides), docs/design-system
Must-not-touch: focus/Escape/Enter/Tab behaviour in Dialog.tsx (a11y tests), danger-dialog non-dismissible rule, src/main, runner scripts, planning/SIGNOFF files

# Goal
REVIEW-1.6.8b CP3 found that the shared `Dialog` (used by 41 files) differs from designs/concept/DialogsV1.png: no accent line on the top edge, no icon badge + `Ã—` header, no divider/tinted footer strip, no details-link slot. Make the one shared component match the board so every dialog inherits it.

## Checkpoints
1. Add optional `icon?: 'info'|'warn'|'error'` (round badge left of the title) and a header `Ã—` close button (only when dismissible; aria-label "Close"). Done when a Dialog test shows the button closes, is absent for danger dialogs, and existing a11yKeyboard tests still pass.
2. CSS: 2px accent gradient line on the top edge (brand tokens only), footer strip with top divider and surface tint, compact padding per the board. Done when `npm run design:check` is OK and no raw colours were added.
3. Optional `details?: ReactNode` slot rendered as the small "Details Â· copy error Â· open log" link row under the message; leave existing callers unchanged. Done when a Gallery entry shows it.
4. Fidelity: `npm run fidelity:compose -- planning/designs/concept/DialogsV1.png <app shot> planning/reports/fidelity/dialogs.png` for the Discard, Export-failed and New-project dialogs (mirage, light, high contrast), then `npm run qa:ui` for the dialog pages and refresh intended baselines. Done when 0 visual fails.
5. `npm run typecheck`, `npm test`, `npm run build`; commit with `git add -f` for new planning files; report planning/reports/FIX-shared-dialog-fidelity.md.

Reading rule: Grep plus offset/limit; never Read styles.css whole.

## Manager decisions already made
- One shared component change, not per-dialog edits.
- Danger dialogs stay non-dismissible by Esc/backdrop and show no `Ã—` (safer than the board); record this deviation in the report.
- Progress dialog, splash, installer and toast boards are not part of this task.
- Explanation paragraphs inside existing dialogs (About and updates etc.) move behind the `?`/details slot in a later task; not here.
