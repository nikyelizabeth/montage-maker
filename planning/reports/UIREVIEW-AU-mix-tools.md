# UIREVIEW-AU-mix-tools

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 2 medium, 4 low). Fix task queued: `planning/queue/2200a12d-FIX-AU-mix-tools-review.md`.

Screen: Music studio › Mixer › Tools › Mix assistant (`src/renderer/src/components/music/MixAssistant.tsx`, mounted in `MasteringPanel.tsx:213` after Reference match). No board exists: judged against the neighbouring Reference match box (`referenceMatchPanel.tsx`), docs/spec/ux-guidelines.md and the UX philosophy addendum.

## Evidence used
- Read myself: `planning/app/shots/mix-tools-preview-1280x800.png`, `planning/app/shots/mix-tools-applied-1280x800.png` (Mirage, 1280x800).
- Code read: `MixAssistant.tsx` (whole, 160 lines), `MixAssistantData.ts` (whole), `MasteringPanel.tsx` mount lines, `referenceMatchPanel.tsx` (buttons/empty states), `src/shared/commands.ts:365`, `src/shared/commandOrganisation.ts:209,500`, `planning/app/checks/mix-tools-ui.mjs`, builder report `planning/reports/AU-mix-tools.md`.
- Grep: `putDecodedMixAnalysis(` has **no production caller** in `src/` (only its definition and the `window.__mmMixTools` hook). `music.mixAssistant` is not in `docs/automation/` (held, as required).
- **Harness paused** (planning/NO-APP-HARNESS exists): Light, High contrast and 1366x768/1920x1080 shots were NOT taken. Not a blocker under the pause rule; the component uses only shared `Button`/`Checkbox`/`SegmentedControl`/`InfoTip` and the same `monitor-speakers`/`mx-cap monitor-box-head`/`refmatch-move` classes as Reference match, so token/theme behaviour should be identical to that box. Theme shots stay owed by the fix task once the harness is back.

## Difference table (reference: Reference match box + ux-guidelines)
| # | Element | Expected (Reference match / guidelines) | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Empty state / next step | Reference match offers real entry points (`Choose reference…`, live capture, `Mix from file…`) | Every real project shows "No track levels are available yet: analyse the clips first" plus a disabled `Apply suggestions` and disabled `Undo suggestions`. There is no way in the app to "analyse the clips" for this panel: nothing in `src/` calls `putDecodedMixAnalysis`, only the harness hook feeds it. Ctrl K "Mix assistant" (category AI, Secondary tier) leads straight to this dead end. | Instruction points to an action that does not exist; two always-disabled buttons (controls that do nothing). Breaks "honest UI" / "next step obvious"; CURRENT-RULES "hide unfinished feature over expose". | **medium** |
| M2 | Apply feedback | Status + undo visible where the user just clicked | `mix-tools-applied-1280x800.png`: after Apply the step list is replaced by "The 1 analysed track is already within the neutral target", the Apply button sits dimmed at the bottom edge, and the "Applied 1 suggestion as one step…" status and the `Undo suggestions` button are below the visible area of the docked Tools pane. Only the fader value in the track header (-4.0 dB) shows that anything happened. | No visible confirmation or undo affordance after the primary action at 1280x800; reads as "nothing happened / already fine". | **medium** |
| L1 | Box heading | Heading visible when the box is focused | In both shots the "Mix assistant" heading and the box frame are scrolled out of the ~140 px docked Tools viewport; only the Target segment shows. `music.mixAssistant` uses `scrollIntoView({block:'nearest'})`, which lands mid-box. | Context lost in the small Tools dock (partly the shared Tools dock height, not only this component). | low |
| L2 | Shortcut text | App convention `Ctrl+K` (status bar, Ctrl K chip) | Status reads "Undo (or Ctrl Z)". | Use `Ctrl+Z`. | low |
| L3 | Step label | Clear "what: from → to" | "Level: Audio 1 0.0 dB → -4.0 dB" runs the track name into the numbers. | Suggest "Level · Audio 1: 0.0 → −4.0 dB". | low |
| L4 | Test hooks in production | Harness-only hooks gated to test runs | `MixAssistantData.ts:46-48` always installs `window.__mmMixTools = { put, clear }`; `MixAssistant.tsx:50-53` adds `mediaIds`. Renderer-only (no IPC, no disk), so no security boundary is crossed, but production builds expose a way to inject fake analysis. | Gate behind the same test/harness flag other hooks use. | low |

MISSING with a real reason (not failures): production analysis feed (needs a main-process analysis read API; protected audio must decode in memory only) and master-level suggestion; masking cuts unproven in-app (need band data). These are the builder's stated deferrals and remain open as a separate task; M1 is about how the UI behaves *while* they are missing.

## UX table (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | `Undo suggestions` duplicates global Undo, but it is scoped (enabled only when the last music undo is "Apply mix suggestions") and mirrors Reference match's `Undo match`. Consistent, acceptable. | ok |
| Look-alike buttons | Apply (primary) / Undo (secondary) styled as in Reference match. | ok |
| Priority tier | Lives under Mixer › Tools (Secondary/Advanced), command tier `secondary`. Correct for an assistant. | ok |
| Labels / tooltips | Target segments carry peak/average titles; InfoTip explains local-only + one undo step. Step label run-on (L3); "Ctrl Z" (L2). | low |
| Registry / Ctrl K | `music.mixAssistant`, category AI, scope music, needs unlocked + music/combined studio; held from automation (not in exposed-commands). Command opens Mixer Tools and scrolls to the box. | ok |
| Next step obvious | No: empty state points to a non-existent action (M1); post-Apply feedback off-screen (M2). | medium |
| Clutter vs space | Target hint line repeats the segment tooltip text; fine. Two disabled buttons in the empty state are clutter (M1). | (M1) |
| Small window | At 1280x800 the docked Tools pane shows ~140 px; heading and result both clipped (L1, M2). 1366x768 not shot (harness paused). | (M2) |
| Keyboard / focus | Shared components, so focus rings and Tab order follow the library; native `<ul>` list of Checkboxes. Not exercised in-app (harness paused). | untested |
| Honest UI / local only | No provider path; nothing applied until Apply; ONE undo step "Apply mix suggestions" (proven by builder harness + unit tests). | ok |

## Owner-rule check
Menu row File Edit View Media AI Tools Window Help present; "Music Video" naming in the studio tabs; Export mix + estimate chip unaffected; no raw buttons/inputs in the component (shared library only).

## Follow-up
- `planning/queue/2200a12d-FIX-AU-mix-tools-review.md` (Status: ready) fixes M1, M2 and L1-L4 and must queue `2200a12e-UIREVIEW-AU-mix-tools-fix.md` after itself (one fix round, review-loop cap).
- Production analysis feed stays a separate task (builder already proposed it to the manager); not part of this fix.

Agent: claude-opus
