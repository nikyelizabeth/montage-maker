## STATE (updated 2026-11-13 by claude-opus)
Last commit: (this commit) MX5c-strip-insert-send-slots-ui: chips + send bars open the strip effects dialog
Done: 1, 2, 3, 4, 5, 6
Next action: none (task done); MX5c1 UIREVIEW queued
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: see git log (MX5c-strip-insert-send-slots-ui commit)
Model: opus
Agents: claude-opus
Id: MX5c-strip-insert-send-slots-ui
Release: 1.6.11
Lane: A
Size: medium
Depends: MX5-strip-inserts-sends-gr
Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/Strip.tsx, src/renderer/src/components/music/InsertStrip.tsx, src/renderer/src/components/music/insertStrip.css
Must-not-touch: src/shared/audioInserts.ts (chain rules, C8), src/shared/music/model.ts, native/

## Goal
MX-5 part 1 (UI): make the insert and send slots on each mixer strip real. Today the strip shows read-only insert chips (`stripChips`) and disabled placeholder slots (`SlotList`, "arrives with the audio engine"). `InsertStrip` (DAW-C8: add, bypass, reorder, remove, parameter editor, presets) exists and is NOT mounted anywhere.

## Checkpoints
1. Mount the existing `InsertStrip` from the strip's own editor area (one place only: no second selector, no duplicate on-screen control). Chip click opens the editor. Done when: the editor opens from a chip and its add/bypass/move/remove edits go through `musicCommand` (one undo step each), tested by the existing insert tests plus one new render test.
2. Sends: replace the disabled placeholder slots with the real send list (`sendBars`) and open a send's level on click. Done when: send level edit is one undo step and sends to returns remain as today.
3. Layout: the strip keeps its width and reserved rows at 1280x800 and 1366x768. Done when: harness screenshots at 1280x800 are committed (git add -f) and compared to the board in planning/designs/concept/ (fidelity table in the report).
4. Shared components and tokens only (docs/design-system/); register new commands through src/shared/commands.ts; Ctrl K shows them.
5. Plugin slot editor: a plugin insert slot opens its editor through the DAW-E5 broker (Depends 3550a for this checkpoint only; skip with a note in the report if 3550a is not done). Done when: a harness check (or a render test with a stub broker) shows the slot's open action calls the broker, or the report records the skip.
6. Help: update the mixer help page with a truthful description of inserts and sends (docs/help/).

## Rules
Model opus (mockup-matching UI). After this task, queue the review MX5c1-UIREVIEW-MX5c-strip-insert-send-slots-ui.md (template planning/templates/UIREVIEW-TEMPLATE.md). Full `npm test` and `npm run build` before the last commit. Taskbar-safe: menus and popovers stay inside the work area.

## Manager decisions
- The insert editor opens from the chip, not as a new panel: reuses the existing inspector surface. Builder decides the exact placement; record it in planning/design/DESIGN-DECISIONS.md.
- Gain reduction, width and polarity controls are out of scope here (MX5a, MX5b).
