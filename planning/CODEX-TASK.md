## STATE (updated 2026-11-18 by claude-opus)
Last commit: 250e92cf5 MX5c1a2: strip-slots self-review report + harness shots (Claude)
Done: cp0, cp1, cp2, cp3 (earlier session); re-verified 2026-11-18 with the harness check, all done-when values pass
Next action: none, task done
Failing: none
Files in progress (uncommitted): none of this task's (pre-existing runner-dirty planning/* paths left alone)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: MX5c1a2-strip-slots-harness-selfreview
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: small
Depends: MX5c1a-FIX-MX5c-strip-slots-dialog-scroll
Owns: src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/components/music/insertStrip.css, test/stripSlots.test.tsx, planning/app/checks/uireview-mx5c.mjs, planning/reports/MX5c1a2-strip-slots-harness-selfreview.md
Must-not-touch: native/, src/main/, src/shared/, src/renderer/src/ui/Dialog.tsx, styles.css, any baseline
Tests: node --import ./test/ts-hooks.mjs --test test/stripSlots.test.tsx; npm run typecheck; full npm test + npm run build before the last commit only if CSS/TSX changes
Patent: none known

## Goal
Finish the visual half of MX5c1a: its code (pinned dialog footer, refusal line at the top of the body, focus on open, inset chip focus ring) landed with unit tests, but the harness could not start (node_modules/electron/dist/electron.exe missing). Verify in the app, self-review, fix what the shots show.

## Checkpoints
0. **Electron present.** If `node_modules/electron/dist/electron.exe` is missing, try `npm rebuild electron` (then `npm install`); if refused, stop with `Result: blocked` naming the refused commands (the manager restores the binary). Done when: the check starts.
1. Run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mx5c.mjs`. Done when: `dialog100/125/150.close.visible` and `.plugins.visible` are true, `refusal.onScreen` true, `chipFocusOnOpen` = `insert-open:compressor`, `focusOnOpen` = `insert-add`, `chipRing-*.offset` = `-2px` with `focusVisible` true.
2. Read the dialog shots (mirage, light, hc, 125, 150, refusal) and the chipring shots (mirage, light, hc); write the fidelity table (element | before | after | fixed) in the report.
3. Refusal while scrolled: if a refusal from the Sends section is out of view when the body is scrolled down, scroll the line into view (`scrollIntoView({ block: 'nearest' })` when `why` changes) and add a render test. Done when: the check (extend it: scroll the body to the bottom before injecting) reports `onScreen` true.

## Manager decisions (already made)
- No separate UIREVIEW (size small, self-review per owner rule 2026-11-13 03:33).
- Refusal stays at the top of the body (refusals come from Sends, below the editor); scroll-into-view only if the scrolled case shows it hidden.
- Shared Dialog stays untouched; per-dialog CSS only.

## Commit rule
One commit per checkpoint that passes its done-when, subject ending `(Claude)`; report + CODEX-LOG line in the last commit. New planning files with `git add -f`.
