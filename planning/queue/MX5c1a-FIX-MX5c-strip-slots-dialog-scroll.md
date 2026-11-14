# Task

Status: queued
Model: opus
Agents: claude-opus
Id: MX5c1a-FIX-MX5c-strip-slots-dialog-scroll
Release: 1.6.11
Lane: A
Size: small
Depends: MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui
Owns: src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/components/music/insertStrip.css, src/renderer/src/components/music/Mixer.tsx (chip focus ring only), test/stripSlots.test.tsx, planning/app/checks/uireview-mx5c.mjs, planning/reports/MX5c1a-FIX-MX5c-strip-slots-dialog-scroll.md
Must-not-touch: native/, src/main/, src/shared/ (no model/command change), src/renderer/src/ui/Dialog.tsx (shared; use the per-dialog pattern), styles.css except removing nothing, any baseline
Tests: node --import ./test/ts-hooks.mjs --test test/stripSlots.test.tsx; npm run typecheck; full npm test + npm run build before the last commit (CSS change, manager rule 2026-11-10 00:50)
Patent: none known

## Goal
Fix the findings of planning/reports/UIREVIEW-MX5c-strip-insert-send-slots-ui.md for the "Effects on <track>" dialog (StripSlotsDialog in InsertStrip.tsx) and the strip chips.

## Checkpoints
1. **Pinned header/footer (medium).** The dialog's head and actions (Plugins…, Close) stay visible; only the body scrolls. Use the existing per-dialog pattern (see styles.css `.ui-dialog.midi-learn-dialog > .ui-dialog-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; }` and head/actions `flex: none`), scoped with `:has(> .ui-dialog-body > .strip-slots)` in insertStrip.css. Done when: `uireview-mx5c.mjs` reports `close.visible` and `plugins.visible` true at 100/125/150 % at 1366x768 with an insert editor open, and the shots show the footer.
2. **Refusal line visible (medium).** The `strip-slots-refused` status renders where the user sees it with an editor open (top of the body, above Inserts, or next to the section that refused). Done when: a render test in test/stripSlots.test.tsx puts the refusal before the Inserts section in DOM order (or inside the refusing section) and a shot with a refusal shows it on screen.
3. **Initial focus (low).** Opened from a chip: focus the opened insert's header/row; from the empty row or "+n": focus "+ Insert"; from a send bar: the slider (already right). The Section toggle no longer starts focused. Done when: the check's `focusOnOpen` reports the insert row / `insert-add`, and a render test asserts it.
4. **Chip focus ring (low).** The chip focus ring is not clipped by the 14 px row (use an inset ring / outline-offset negative, or box-shadow inset), in every theme. Done when: strip shots in mirage/light/hc show a full ring.
5. Self-review (owner rule 2026-11-13 03:33; no separate UIREVIEW): re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mx5c.mjs`, Read the dialog shots (mirage, light, hc, 150 %) and the strip shots, and write the fidelity table (element | before | after | fixed) in the report.

## Manager decisions (already made by the reviewer)
- No MX5c1b UIREVIEW: the findings are medium/low; this task self-reviews.
- Do not change the shared Dialog component; scope the fix to the strip-slots dialog like midi-learn/perf/plugins dialogs do.
- Out of scope: GR/WIDTH/PHASE rows (MX5a/MX5b), Post/Pre look (low, polish backlog), the 150 % transport wrap (pre-existing).

## Commit rule
One commit per checkpoint that passes its done-when, subject ending `(Claude)`; report + CODEX-LOG line in the last commit. New planning files with `git add -f`.
