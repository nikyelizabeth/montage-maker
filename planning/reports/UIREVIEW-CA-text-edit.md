# UIREVIEW-CA-text-edit — "Edit by transcript" (Titles & text, Advanced)

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 high, 4 medium) — fix task `planning/queue/2000a11c-FIX-CA-text-edit-review.md`, re-review `planning/queue/2000a11d-UIREVIEW-CA-text-edit-fix.md`; low items in `planning/queue-hold/2000a11-HOLD-CA-text-edit-polish.md`.

## Evidence read
- Shots (Read as images): `planning/app/shots/ca-text-edit-panel.png`, `ca-text-edit-cut.png` (both 5120x1392, Mirage dark, Advanced mode only).
- Code (read-only): `src/renderer/src/components/TranscriptPanel.tsx`, `TextPanel.tsx:178-183` (`{!quick && <details>…}`), `src/renderer/src/useShortcuts.ts` (global window keydown), `src/shared/commands.ts` (Left/Right/Delete bindings).
- Builder report `planning/reports/CA-text-edit.md` (Not done: multi-mode shots, ≤1280x800, filler harness, long-transcript budget).
- No board exists for this panel; judged against ux-guidelines, CURRENT-RULES (help text, registry, themes, keyboard) and usability.
- No new shots were taken in this review (agent session cannot run hw.ps1 harness checks unattended); missing evidence is a finding for the fix task.

## What works (seen in the shots)
- Panel sits inside Titles & text as a collapsed `Edit by transcript` disclosure: right priority tier (Advanced, Secondary).
- Video picker, "Find a word" field, disabled "Cut selection" until a selection exists: honest UI.
- Words wrap per sentence; current word is bold and follows the playhead (shot 2: "Second" bold at 00:00:01.500).
- After a cut the notice "Cut 0.8 s." appears (harness: 3 s -> 2.233 s), timeline shortened, undo restores (harness PASS 6).
- Menu row File Edit View Media AI Tools Window Help present; AI button + estimate chip unchanged; Quick hides the panel in code.

## Difference / usability table
| # | Element | Expected | App | Severity |
|---|---|---|---|---|
| H1 | Help page + tutorial | Owner rule: user-visible feature needs a docs/help page with real harness shots and a truthful tutorial step | No help page mentions "Edit by transcript" (grep docs/: 0 files) | **high** |
| M1 | Keyboard walk (Tab) | One tab stop for the word list (roving tabindex), arrows move inside | Every word is a `Button` with its own tab stop: a long transcript forces hundreds of Tab presses to reach the filler list / Import font file | medium |
| M2 | Key leak to global shortcuts | Arrow/Delete handled by the word list stop there | `onKey` calls `preventDefault` but not `stopPropagation`; the window listener in `useShortcuts.ts` still matches. In Music Video (combined) studio `music.locateBack/Forward` (Left/Right, not `local`) would also move the music playhead while arrowing words. Needs verification + fix (stopPropagation or treat like `sliderHandledKey`) | medium |
| M3 | Selection state visibility | Selected range clearly distinct from current word (bold) and search hit (underline), in every theme incl. High contrast | Not shown in any shot; relies on `Button selected` style at `padding 0 3px` — unverified, likely faint on Light/Gray/HC | medium |
| M4 | Evidence: themes, size, modes, fillers | Shots in Mirage, Light, Gray, HC (all-themes rule), at ≤1280x800, Quick (panel absent) vs Advanced, filler/pause list with ticks | Only Mirage dark at an unrealistic 5120x1392 window; filler list never shown (stub transcript has no fillers) | medium |
| M5 | Command registry | "Cut selected words" reachable in Ctrl K with its Delete shortcut shown (registry rule) | Action exists only as a panel button + local key; not in Ctrl K / shortcut list | medium |
| L1 | "Reject all" (filler list) | Label that says what it does | It only unticks; "Clear ticks" is clearer, "Reject" suggests discarding the candidates | low |
| L2 | Styling | Classes/tokens from the design system | Inline styles (`padding`, `maxHeight: 260`, `fontWeight`, `textDecoration`, list `maxHeight: 140`) | low |
| L3 | Find a word | Hit count and next/previous hit | Underline only; no count, no jump | low |
| L4 | Permanent hint "Word times are estimated within each sentence." | Help text behind "?" / tooltip (owner 2026-11-08 02:29) | Always-visible line under the list | low |
| L5 | Field layout in narrow inspector | Label inline or aligned like other inspector rows | "Video" label stacked above a short select; "Find a word" field narrower than the row | low |

## MISSING with builder reason (not failures)
- Speaker labels: no diarisation data (pyannote excluded by owner).
- Word-level timing: transcript has segment timing only; even split, disclosed in UI.
- Disk-only media: needs a Library asset; panel shows a hint.

## Checks requested by the task
- Usability: flow is clear (pick video -> click/shift-select words -> Cut selection / Delete -> one undo step). OK apart from M1/M5.
- All themes: **not evidenced** (M4).
- ≤1280x800: **not evidenced** (M4).
- Quick/Standard/Pro: code hides the panel when `quick`; Standard/Pro show it — no shots (M4).
- Keyboard walk: arrows / Shift+arrows / Delete implemented in `onKey`; Tab walk poor (M1); possible global key leak (M2).

## Manager: delete
none
