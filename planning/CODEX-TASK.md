## STATE (updated 2026-11-20T00:00:00Z by claude-opus)
Last commit: 2e054551b SEC-vault-hardening-dumps-rest: stale re-promotion closed
Done: cp1, cp2, cp3 (all by lane B cursor 01c56881b/0bbd79c4f + cp3, integrated in 3ec9986b0); re-verified insertEditor 16/16
Next action: none — task closed as stale re-promotion
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UX-convolution-reverb-own-ir-editor-hints
Release: 1.6.12
Lane: A
Size: small
Depends: FEATURE-convolution-reverb-user-ir-finish
Owns: src/renderer/src/components/music/fx/FxVisual.tsx, src/renderer/src/components/music/fx/InsertEditor.tsx (convolution reverb `ir` parameter presentation only), src/renderer/src/components/music/fx/ConvIrPanel.tsx, src/renderer/src/components/music/insertStrip.css (tokens only), test/ (fxVisual / insertEditor / convIrPanel tests), docs/help/music/effects.md (convolution section), docs/help/music/images/, planning/app/checks/conv-ir-import.mjs
Must-not-touch: native/, the protocol 28 `ir` wire format, src/shared/music/convIr.ts refusal rules, protected-media contracts, stable 1.2.0 data
Patent: none known (convolution reverb with user impulse responses is decades-old common practice)

## Goal
Two differences found by the self-check of FEATURE-convolution-reverb-user-ir-finish (planning/reports/FEATURE-convolution-reverb-user-ir-finish.md, self-check table), both outside that task's Owns:
1. With **IR source = Own file** and a usable file, the decay drawing (FxVisual `ConvDecay`) still labels and draws the built-in space ("Studio room Â· 1.1 s"). It must describe what plays.
2. With **Own file**, the **Impulse response** choice (built-in spaces) stays enabled with no hint, although it only matters as the fallback space.

## Platform fit
Reuses: shared `Select`/Knob controls, existing FxVisual decay drawing, `convIrState` (shared). Registers: nothing new. Specialised: convolution reverb only. Tests: jsdom. New shared pattern: no.

## Manager decisions (already made, keep them)
- Drawing with a usable own file: label `<file name> Â· <length> s` and draw a plain decay ending at the file length (no waveform analysis of the IR in the renderer; the renderer never reads the file). Fallback state keeps drawing the built-in space and its name.
- The Impulse response choice stays enabled (it is the fallback space and keeps its value); its label reads **Fallback space** while Own file is chosen (tooltip: "Plays when your own file cannot be used"). Never hide it.
- No new help paragraph in the working UI; the help page line "The decay drawing and the Impulse response choice still describe the built-in space" is updated to the new truth.

## Checkpoints
1. FxVisual: drawing + label follow `convIrState` (user â†’ file name and length; builtin/fallback â†’ built-in space). Done when: a jsdom test renders all three states and asserts the label text.
2. InsertEditor: Impulse response label "Fallback space" while source = Own file, tooltip as above. Done when: jsdom test asserts the label in both source states.
3. Re-run `planning/app/checks/conv-ir-import.mjs` at 1366x768 and 1440x900 (hw.ps1, desktop mode), Read the shots, update the help line + image if it changed, report table. Typecheck + touched tests; full npm test before the last commit (CSS rule).

## Commit rule
One commit per checkpoint, subject ends with (Claude); STATE updated before every commit.
