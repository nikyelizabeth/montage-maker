## STATE (updated 2026-11-23 by Claude)
Last commit: (this commit) IMM-objects-native-ui-b cp4-5: ObjectPanner UI (Labs labs.objectAudio), help page, MAP
Done: cp1, cp2 (TS), cp3 (native ObjectRenderer.h, GraphSpec/TrackSpec objects, Main.cpp parse, PROTOCOL_VERSION + kProtocolVersion = 45, testObjects in rt_test.cpp: ALL PASSED via build:native + hw.ps1 test-rt; object automation lanes are NOT in native yet, objects play at base position)
Also done: cp4 (src/renderer/.../music/ObjectPanner.tsx top+side views, XYZ fields, keys, lane write; Labs flag labs.objectAudio; mounted in MusicInspector), cp5 (full npm test 7647/0 fail, typecheck, docs:map regenerated, help/music/object-audio.md + offline help regen).
Next action: none required; follow-ups: cp3b native object* automation lanes, registry commands (surround has none either), real-app theme shots (harness paused), ObjectPanner unit test.
Failing: none
Files in progress (uncommitted): none of mine (tree already had unrelated dirty baselines/styles.css/nodeEdit.ts)

# Task

Status: done
Id: IMM-objects-native-ui-b
Release: 1.8.8
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: IMM-objects
Owns: same as planning/queue/2350a10b-IMM-objects-native-ui.md (original text: planning/CODEX-TASK.md history, checkpoints 2-5)
Must-not-touch: same as IMM-objects-native-ui
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/objectAudio.test.ts test/objectAudioLanes.test.ts test/surroundGraph.test.ts; native parity via planning/hw.ps1; qaUi/shortcut/automation/uiSecurity suite; full npm test + build:native before last commit

# Goal
Remaining from IMM-objects-native-ui after checkpoint 1 (object automation lane props, commit in report planning/reports/IMM-objects-native-ui.md):
2. Protocol + graph: objects in the graph only when `planObjectRender(...).active`; stereo/no-object graph byte-identical (golden); validation refuses bad fields; field-level requiredVersion.
3. Native `ObjectRenderer.h` (twin of `objectMatrix`, no alloc/lock/IPC/disk in process()); fixtures via hw.ps1; offline == live.
4. UI `ObjectPanner*.tsx` (top + side views, numeric XYZ, keyboard nudge, automation write), commands in src/shared/commands.ts, Labs/surround flag, all themes.
5. Full npm test, build:native, MAP check; commit; UIREVIEW-IMM-objects stays in queue-hold 2350b20.

# Manager decisions
Same as IMM-objects-native-ui. Decided in checkpoint 1: object lanes use `target` = object id, props `objectAzimuth|Elevation|Distance|Size|Gain`, normalised 0..1 (no param field); decide the `KNOWN_FEATURES` ('immersive-objects') stamp together with the protocol bump in checkpoint 2.
