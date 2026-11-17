Status: ready
# Task
Model: sonnet
Agents: claude
Id: POLISH-R12b-surround-panner
Release: 1.6.12
Lane: A
Size: small
Depends: FIX-UIREVIEW-R12b-surround-panner
Owns: src/renderer/src/components/music/SurroundPanner.tsx, test/surround*.test.ts(x), planning/app/checks/r12b-surround-pan.mjs, planning/app/shots/r12b-surround-*, planning/reports/POLISH-R12b-surround-panner.md
Must-not-touch: native/, audio graph/protocol
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/surround*.test.ts; harness r12b-surround-pan.mjs

# Goal
Low polish findings 6-9 of planning/reports/UIREVIEW-R12b-surround-panner.md.

## Checkpoints
1. Speaker labels stay readable when the source dot sits on a speaker: render the labels above the source with a --panel-2 halo, or push them outward. Done when a shot with the source at the front shows "C".
2. The Master format Select uses the compact field width. Done with a shot.
3. Esc during a pad drag cancels it (drop the draft, release lanes, no commit); pointercancel/lostpointercapture do the same. Done when a test or harness check shows no undo step after Esc.
4. Commit only on the key up of a handled key (arrows/Home), so releasing Shift mid-gesture does not split the undo step. Done when the harness shows one undo step for Shift+held Left with Shift released first.

## Manager decisions
- Tokens and shared components only.
