# UX-convolution-reverb-own-ir-editor-hints — report

Agent: cursor
Result: done

## Journey status
Music Studio convolution reverb with **Own file**: the decay drawing now names the usable file (`Hall IR stereo.wav · 1.5 s`) and draws a plain decay to its length; while Own file is chosen the built-in space picker reads **Fallback space** (tooltip: "Plays when your own file cannot be used") and stays enabled. Fallback (no file / unusable) still draws the built-in space. No journey stage regressed in the checks run.

## What and why
- **cp1 FxVisual**: `ConvDecay` calls `convIrState`. User → label `<name> · <length> s` + plain pre-delay/decay to file length (no file IO). Builtin/fallback → existing built-in envelope. Optional `sources` prop; defaults to the open project's sources so InsertStrip needs no wiring (outside Owns).
- **cp2 InsertEditor**: when `convWantsUserIr`, the `ir` param label is **Fallback space** with the tooltip above; control stays enabled.
- **cp3**: harness check asserts the new labels/kinds; help line updated; help shot refreshed; MAP regenerated after renderer inventory change.

## Codex decisions
- Sources for the decay label: optional prop + project-store fallback inside FxVisual (keeps InsertStrip out of Owns).
- Plain user decay: silent through pre-delay, then straight fall to −60 dB at file length (no trim in the drawing; length is source metadata).
- models.test.ts "huge body without content-length" fails on this tree (5040 tests / 5014 pass / 1 fail); outside Owns and known from earlier lane B runs — not introduced here; not a stop.

## Commits
- 01c56881b cp1 FxVisual ConvDecay + jsdom three-state labels
- 0bbd79c4f cp2 InsertEditor Fallback space + jsdom
- (cp3) harness assert, help, shots, MAP, report

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx`: **13 pass / 0 fail** (includes three-state FxVisual + Fallback space).
- `npm run build`: built.
- `powershell … planning/hw.ps1 check planning/app/checks/conv-ir-import.mjs 1366x768`: **pass** (decay `Hall IR stereo.wav · 1.5 s` / `user`; Fallback space + tip; nofile `fallback` keeps Studio room).
- same check **1440x900**: **pass**.
- Full `npm test`: **tests 5040, pass 5014, fail 1, skipped 25** — sole failure `test/models.test.ts` "huge body without content-length stops at the expected size" (`server was cut off early`); re-run of that file alone still fails (pre-existing / outside Owns).
- `npm run docs:map` + check: refreshed after renderer change.

## In-app shots reviewed
`planning/app/shots/conv-ir-stereo-{mirage,light,hc,pink}-1366x768.png`, `conv-ir-stereo-nofile-mirage-1366x768.png` (and 1440 set from harness). Visible: decay label file name with own file; Studio room on nofile; **Fallback space** next to IR source Own file; readable in mirage/light/hc/pink.

### Self-check table
| element | expectation | app | status |
|---|---|---|---|
| Decay with usable own file | `<name> · <length> s`, plain decay | Hall IR stereo.wav · 1.5 s, data-ir-kind=user | fixed |
| Decay fallback / builtin | built-in space name | Studio room · 1.1 s | ok |
| Impulse response / Own file | label Fallback space, enabled, tip | yes | fixed |
| Impulse response / Built-in | Impulse response | yes | ok |
| Help line | new truth | effects.md updated | ok |

## Re-promotion check (2026-11-20, Agent: claude-opus)
Promoted to lane A again although already done on lane B and integrated on develop (3ec9986b0). Verified on develop: `Fallback space` + tooltip in InsertEditor.tsx:98/296, help line effects.md:84, FxVisual three-state test (data-ir-kind builtin/user/fallback, test/insertEditor.test.tsx:191-209). `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx`: tests 16, pass 16, fail 0. No code change; harness not re-run (no UI change since). Result: done.

## Follow-ups
- None for this task. Pre-existing `models.test.ts` huge-body assertion may need a separate fix task (outside Owns).
- Manager: delete — none.
