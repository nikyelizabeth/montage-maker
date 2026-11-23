## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) FIX-NOTES-lyrics-follow-review cp1-cp4
Done: cp1 footer, cp2 no bold, cp3 harness paused (arithmetic + test), cp4 report (re-review already queued as queue/2170a03b-UIREVIEW-NOTES-lyrics-follow-b.md)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see CODEX-LOG line
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-NOTES-lyrics-follow-review
Release: project-notes
Lane: A
Size: small
Depends: UIREVIEW-NOTES-lyrics-follow
Owns: src/renderer/ (Notes panel / lyrics follow only â€” keep bounded: components/notes/NotesPanel.tsx, components/notes/lyricsFollow.css, styles.css .notes-* rules only), test/notesLyricsFollow.test.tsx, planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/FIX-NOTES-lyrics-follow-review.md
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; src/shared/commands.ts (no new command or shortcut); weakening security/encryption/protected-media/parity tests; native/; baselines; planning/reports/fidelity/SIGNOFF.md
Tests: node --import ./test/ts-hooks.mjs --test test/notesLyricsFollow.test.tsx test/notesPanel.test.tsx; then the UI gate (AGENT-PROMPT rule 8); npm run typecheck; full npm test before the last commit (CSS change, manager rule 2026-11-10)

# Goal
Fix the medium finding from planning/reports/UIREVIEW-NOTES-lyrics-follow.md (boards ProjectNotes.png, ProjectNotes-light.png).

## Differences to fix
1. (medium) **Lyrics actions below the fold at 1366x768.** `.notes-lyrics-actions` (Insert current time, Sync to arrangement) comes after the follow list (max 40vh) and the editor (min-height 240px) inside the scrolling `.notes-body`. With 5 or more timed lines it is off-screen at 1366x768. Board: both buttons form a footer pinned to the bottom of the Notes panel.
2. (low, optional) Current line is bold (`font-weight: 600`) and reflows as the playhead moves. Board: pink edge + tint only, regular weight. Remove the bold.

## Checkpoints
1. Footer: render the lyrics actions as a panel footer that stays visible (outside `.notes-body`, or `position: sticky; bottom: 0` with `var(--panel)` background) for Lyrics documents only. Keep the same Buttons, test ids, titles and disabled state. No new controls, raw colours or sizes (tokens only).
   Done when: a component test asserts `notes-insert-time` is rendered in the footer container (not inside the scrolling body), and existing notesLyricsFollow tests (focus/caret unchanged, own undo step) still pass.
2. (optional) Remove the bold from `.is-current`. Done when: CSS diff only, and the tests stay green.
3. Evidence: if `planning/NO-APP-HARNESS` is gone, shoot the Notes panel with a Lyrics document of 8+ timed lines at 1366x768 in Mirage and Light, and compare with the boards (`npm run fidelity:compose`). If the harness is still paused, write "harness paused" and show the arithmetic/test instead (not a blocker).
4. Report planning/reports/FIX-NOTES-lyrics-follow-review.md with a table (element | board | app | fixed/MISSING-with-reason). Write the follow-up review **planning/queue-hold/2170a03b-UIREVIEW-NOTES-lyrics-follow-fix.md** (same structure as UIREVIEW-NOTES-lyrics-follow: Kind uireview, Model opus, Depends FIX-NOTES-lyrics-follow-review, Owns its report + fidelity images only). Review-loop cap: this is the only FIX round. Anything left after the re-review goes to queue-hold polish, not another FIX.

## Manager decisions (already made by the reviewer)
- Lyrics list + editable TextArea together (parent D1) stays. Do not remove the editor.
- Section â†” arrangement headings and the "â†³ arrangement â€¦ bars" row stay MISSING (later NOTES slice). Out of scope here.
- Sync to arrangement stays disabled with its truthful tooltip.
- No keyboard shortcut for Insert current time (held command).
- Badge colour (accent vs board pink): builder's judgement. Only change it if an existing Badge tone matches the board pink.

Commit rule: one commit per checkpoint, subject ends with `(<Agent>)`; git add -f for planning files.
