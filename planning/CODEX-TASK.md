## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (IMM-objects-native-ui checkpoint 1)
Done: checkpoint 1 (object automation lane props + test)
Next action: continue in queue/2350a10c-IMM-objects-native-ui-b.md (checkpoints 2-5)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IMM-objects-native-ui
Release: 1.8.8
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMM-objects
Owns: native/audio-service/src/ObjectRenderer.h (new); native/audio-service/src/SurroundPanner.h (distance/size only if required; never fork the law); src/shared/audioProtocol.ts + src/main/audioService* (object render only); src/shared/music/automation*.ts (object lane props); src/renderer/src/components/music/ObjectPanner*.tsx (new); src/renderer/src/components/music/SurroundPanner.tsx (reuse hooks only); src/shared/commands.ts (object panner entries); test/objectAudio*.test.ts; native object fixtures; docs/MAP.md if regenerated; planning/reports/IMM-objects-native-ui.md
Must-not-touch: binaural/ADM/calibration UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; channelLayout registry; RT allocations/locks; hardware device settings; Dolby SDK
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/objectAudio.test.ts test/surroundGraph.test.ts; native object/surround parity via planning/hw.ps1; node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; full npm test + build:native before the last commit
Patent: record spatial DSP notes in report

# Goal
Finish IMM-objects. The TS model, validation, `setObjectAudio` command and the TS gain law (`objectMatrix`, `planObjectRender`, XYZ view) landed in IMM-objects (see planning/reports/IMM-objects.md). Remaining: native render, sample-clock automation lanes, protocol, and the 3D object panner UI.

# Manager decisions (made in IMM-objects)
- Objects are stored polar only (azimuth/elevation/distance/size/gainDb); XYZ is a UI view (`polarToXyz`/`xyzToPolar`).
- Object matrix = `surroundPanMatrix` (size -> spread) x distance gain `min(1,1/d)` x gainDb. The native kernel must reproduce `objectMatrix` exactly (twin of SurroundPanner.h); no second law.
- One whole-section command `setObjectAudio` (one undo step); empty section removes the key.
- No `requires` stamp yet: decide in checkpoint 1 whether older builds ignoring objects needs `KNOWN_FEATURES` ('immersive-objects') in migrate.ts; if yes bump with a test.
- Protocol: field-level `requiredVersion` for the object block, coordinated with IMM-binaural/IMM-calibration bumps.

# Checkpoints
1. Automation: add object lane props (`objectAzimuth|Elevation|Distance|Size|Gain` keyed by object id) beside `SURROUND_AUTOMATION_PROPS`, using `objectWithLanes`. Done when: test showing lane value at a sample boundary equals `objectWithLanes`, and the automation tests pass.
2. Protocol + graph: carry objects in the graph description only when `planObjectRender(...).active`. Done when: stereo/no-object graph text is byte-identical to before (golden), validation refuses bad fields.
3. Native `ObjectRenderer.h`: fixed arrays, configured off the audio thread, no alloc/lock/IPC/disk in `process()`. Done when: native fixture tests (speaker-position, constant-power sweep, automation at sample boundaries, zero objects bit-identical) pass via hw.ps1, and an offline render equals live for a deterministic fixture.
4. UI `ObjectPanner*.tsx`: top + side views, numeric XYZ, keyboard nudge, automation write; commands in `src/shared/commands.ts` (Ctrl K); shared components/tokens, all themes; behind the Labs/surround flag. Done when: component tests + qaUi/shortcut/automation/uiSecurity tests pass; no raw button/input.
5. Full `npm test`, `build:native`, MAP check; commit; queue UIREVIEW-IMM-objects (already in queue-hold 2350b20: manager places).
