## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (IMM-objects TS model + gain law)
Done: cp1 audit, cp2 model + TS law + setObjectAudio, cp3 typecheck + targeted tests
Next action: run planning/queue/2350a10b-IMM-objects-native-ui.md (native renderer, automation lanes, protocol, UI)
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: IMM-objects
Release: 1.8.8
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMM-contract
Owns: src/shared/music/objectAudio.ts (new); src/shared/music/model.ts (+ additive object/bed fields only); src/shared/music/commands.ts / automation*.ts as needed for object position automation; native/audio-service/src/ObjectRenderer.h (new); native/audio-service/src/SurroundPanner.h (extend distance/size only if contract requires â€” never fork law); src/shared/audioProtocol.ts + src/main/audioService* wiring for object render only; src/renderer/src/components/music/ObjectPanner*.tsx (new); src/renderer/src/components/music/SurroundPanner.tsx (reuse hooks only); src/shared/commands.ts registry entries for object panner; test/objectAudio*.test.ts / native object fixtures; docs/MAP.md if regenerated; planning/reports/IMM-objects.md
Must-not-touch: binaural/ADM/calibration UI files (other IMM-*); docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; rebuilding channelLayout registry; RT allocations/locks; hardware device settings; Dolby SDK
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<object-related>.test.ts; native object/surround parity via planning/hw.ps1 when DSP touched; full npm test + build:native before final if last A DSP commit of stage
Patent: record spatial DSP notes in report

# Goal
Ship **object authoring + 3D panner**: optional object/bed data on the music model (stable ids, portable coordinates, automation on the sample clock), native objectâ†’layout render reusing the surround panner law, and a 3D object panner UI (top/side, numeric XYZ, keyboard nudge, automation write). Fold drafts 512004â€“512006 + queue-hold object-* + 5127 UI.

# Acceptance
- Create/edit/delete objects/beds with undo; finite/range validation; additive save/load; old projects without objects byte-stable on resave; unknown-field retention.
- Native tests: object at a speaker position feeds that speaker; constant-power sweep; automation at sample boundaries; zero objects = bit-identical to pre-change; stereo/no-object projects load no spatial object stage.
- Offline render equals live for a deterministic fixture; no RT alloc/lock/IPC/disk on audio thread.
- UI: registry commands (Ctrl K), shared tokens/components, keyboard + numeric alternatives, all themes; menu row preserved; no second page selector.
- Behind Music immersive surfaces only as contract specifies; nothing in exposed-commands.json.

# Done when
Targeted + native tests quote real output; typecheck green; ledger gaps for objects/3D panner closed; UIREVIEW may follow.

# Checkpoints
1. Audit IMM-contract + model/automation/SurroundPanner. Done when patch plan + protocol bump (if any) named.
2. Implement model + DSP + UI. Done when acceptance fixtures pass.
3. Typecheck + targeted/native tests; MAP; commit; queue note for UIREVIEW-IMM-objects (manager places).

# Manager rules (1.8.8 Immersive audio)
- Additive only; no RT alloc/lock; no GPL; OWNER-PRESENT for real-device soak if claimed.
- Stereo zero spatial load; never rebuild layout registry.
- PREP version = next after 1.8.7 (ask manager if unclear); R Depends PREP + R-release-1.8.7.

# Manager decisions
- Merge object-model + object-dsp + object-ui into one Id; do not re-queue surround panner as greenfield.

## Manager notes
- Apply must-fix items for this feature from planning/reports/IMM-contract.md. Use shared ui components; run test/ui/qaUi.test.ts before finishing.
