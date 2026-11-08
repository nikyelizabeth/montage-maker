# UX-profile-dialog-shot report

Agent: claude
Result: partial (checkpoint 3 composite not produced: command refused by the session's permission mode)
Lane: A (montage-maker-dev, develop)

## What and why
The Profile dialog (Settings > Profile…, Security menu) needed a fresh shot over the new Home for the 3444g baseline, and to follow the DialogsV1 pattern (compact rows, explanations behind "?", primary Save + Cancel on the right).

## Checkpoints
1. **Shots (done).** `planning/app/checks/ux-profile-dialog-shot.mjs` opens Security > Profile… over the Home at 1440x900 in Mirage, Light and High contrast, moves the pointer off the dialog before each shot. Output: `planning/app/shots/ux-profile-{mirage,light,hc}-1440x900.png`. Run before the change (baseline) and after it (final).
2. **Pattern (done).** `ProfileDialog` in `src/renderer/src/components/HomePage.tsx`:
   - Name field: the explanation line under the field moved behind a "?" popover (`Popover` from `ui/Popup.tsx`). A validation problem still shows inline. `DisplayNameInput` gained an optional `quietHint` prop; NamePrompt is unchanged (it does not pass it).
   - "Open automatically" row: explanation (including the app-lock note) moved behind its own "?" popover.
   - Buttons (Set up / Manage / Sign out) grouped in a `profile-actions` row; the setup outcome message is a hint line below.
   - CSS: `.profile-row`, `.profile-actions` added beside `.display-name-field` in `src/renderer/src/styles.css`.
   - Not changed: profile/encryption logic, the shared `Dialog` (no accent top line added there; that is a shared-library change outside this task's Owns). Cancel keeps the existing secondary button style (no ghost variant exists in ui.css for it).
3. **Composite (NOT done).** Target `planning/reports/fidelity/profile.png` (app shot left, `planning/designs/concept/DialogsV1.png` right). Two attempts to run ffmpeg (`node_modules/ffmpeg-static/ffmpeg.exe`, hstack) were refused: "Permission to use Bash ... denied because Claude Code is running in don't ask mode". Per the owner's rules I did not look for a way around the refusal. Next step needs an allowed command, or the owner runs it.

## Modules touched
- `src/renderer/src/components/HomePage.tsx` (ProfileDialog, DisplayNameInput). Depends on `ui/Dialog`, `ui/Popup`; no new dependency direction.
- `src/renderer/src/styles.css` (profile classes only).
- `planning/app/checks/ux-profile-dialog-shot.mjs` (new harness check).

## Commands and output
- `npm run typecheck` : `tsc --noEmit` exited with no errors.
- `node --import ./test/ts-hooks.mjs --test test/a11yKeyboard.test.tsx` : `ℹ tests 7`, `ℹ pass 7`, `ℹ fail 0` (includes "ProfileDialog: Escape closes").
- `npm test` : `ℹ tests 2903`, `ℹ pass 2902`, `ℹ fail 0`, `ℹ cancelled 0`.
- `npm run build` (run after the source edit; no source change since) : `✓ built in 627ms` (renderer), exit OK.
- `hw.ps1 check planning/app/checks/ux-profile-dialog-shot.mjs` : three shots written, `notes: []`, no error.

## In-app checks
- Mirage (post-change) and HC (pre-change) shots viewed. The dialog shows the title, the name row with "?", the checkbox row with "?", Set up profiles…, and Cancel / Save (pink primary) right-aligned. No inline explanation paragraphs remain. The Light shot was written but not viewed by me.
- Shots: `planning/app/shots/ux-profile-mirage-1440x900.png`, `ux-profile-light-1440x900.png`, `ux-profile-hc-1440x900.png`.

## Follow-ups
- Compose `planning/reports/fidelity/profile.png` (blocked by the permission refusal above). Then add the SIGNOFF row (manager).
- Stray file `planning/app/compose-profile.txt` (created during the compose attempt; deletion was refused). Delete it. It is not committed.
- Shared `Dialog` accent line from DialogsV1 is a library change for all dialogs; not in this task.
- Not committed: `planning/CODEX-TASK.md` and `planning/CODEX-LOG.md` already had uncommitted changes before this task, so they are left for the owner/runner (STATE is written in CODEX-TASK.md).

## Deviations
- No follow-up queue file: the task text says "No follow-up file". The remaining step is one command that was refused; a queued task would hit the same refusal.
