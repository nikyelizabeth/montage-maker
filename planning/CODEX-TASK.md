# Task

## STATE (updated 2026-11-22T23:40 by claude-opus)
Last commit: (this commit) FIX-CA-text-edit-review: Edit by transcript key leak, one tab stop, selection style, Ctrl K command, help + harness (Claude)
Done: 1, 2, 3, 4, 5, 6, 7
Next action: none — re-review 2000a11d-UIREVIEW-CA-text-edit-fix runs next.
Failing: none
Files in progress (uncommitted): none

Status: done
Output: see CODEX-LOG (FIX-CA-text-edit-review)
Overlap-ok: yes
Model: opus
Agents: claude-opus
Id: FIX-CA-text-edit-review
Release: 1.8.3
Lane: A
Size: small
Depends: UIREVIEW-CA-text-edit
Owns: src/renderer/src/components/TranscriptPanel.tsx, src/renderer/src/components/TextPanel.tsx, src/renderer/src/styles.css (transcript-* rules only), src/shared/commands.ts (one new command), docs/help/, planning/app/checks/ca-text-edit.mjs, planning/app/shots/ca-text-edit-*, test/transcriptTextCut.test.ts, planning/reports
Must-not-touch: native/, src/main/, src/shared/montage/textCut.ts semantics, any baseline

## Goal
Fix the high/medium findings of `planning/reports/UIREVIEW-CA-text-edit.md` for "Edit by transcript" (Titles & text, Advanced). Review-loop cap: this is the ONE fix round.

## Checkpoints
1. M2 key leak: word-list Left/Right/Shift+arrows/Delete/Backspace must not also run global shortcuts (e.g. `music.locateBack/Forward` in Music Video). Use `stopPropagation` in `onKey` or a shared "handled by focused widget" check like `sliderHandledKey`. Done when: a small unit test (or harness step in Music Video studio) shows arrowing a word does not move the music playhead.
2. M1 roving tabindex: the word list is ONE tab stop (selected or current word tabIndex 0, others -1); arrows move focus. Done when: harness Tab walk reaches "Cut selection" -> word list -> next control in â‰¤3 Tabs.
3. M3 selection style: selected words get a visible `transcript-word.selected` style from tokens (selection colour), distinct from current (bold) and hit (underline); move inline styles to CSS classes (fixes L2 at the same time). Done when: shot with a 3-word selection is clearly visible in Mirage, Light, Gray and High contrast.
4. M5 registry: register `text.cutTranscriptSelection` ("Cut selected words", shortcut Delete, `local: true`, scope text panel) in `src/shared/commands.ts`, routed to the panel's cut; keep it held from automation unless reviewed; update shortcut snapshot / inventory (`npm run ui:inventory`). Done when: Ctrl K finds "Cut selected words" and `test/shortcutSnapshot.test.ts` passes.
5. H1 help: add `docs/help/...` page section "Edit by transcript" (select words, Delete, fillers/pauses review, undo, estimated word times, Library-only) with real harness shots copied via `npm run help:shot`, and a truthful tutorial step. Done when: page exists and links from the help index.
6. M4 evidence: extend `planning/app/checks/ca-text-edit.mjs` to shoot at 1280x800: Advanced with selection (Mirage, Light, Gray, HC), Quick (panel absent), and the filler/pause list (use a stub transcript containing "um" and a â‰¥0.8 s gap; tick one, apply, undo). Run via `planning/hw.ps1 check`. Read every shot yourself.
7. Before final commit: `npm run typecheck`, `node --import ./test/ts-hooks.mjs --test test/transcriptTextCut.test.ts test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`; CSS changed => full `npm test` (manager rule 2026-11-10).

A new review `planning/queue/2000a11d-UIREVIEW-CA-text-edit-fix.md` follows this task (already queued).

## Manager decisions (from the reviewer)
- Low findings (L1 "Reject all" label, L3 hit count/next, L4 hint behind "?", L5 field layout) are in `planning/queue-hold/2000a11-HOLD-CA-text-edit-polish.md`, not in this task; L2 is fixed with M3.
- Command stays `local` (panel-focused), no new global Delete binding.
