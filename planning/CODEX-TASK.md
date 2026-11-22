## STATE (updated 2026-11-22 by Claude)
Last commit: (this commit) 1.8.3 captions: 4925-CA-K9-timed-track cp2b UI entry + SRT/VTT export
Done: cp1 audit, cp2 engine, cp2b UI: Library More > "Add captions to the montage" (IPC text:captionsFromAsset), Text panel Export .srt/.vtt (IPC text:saveSubtitles), help page; full npm test green after fixing the raw-controls allowlist
Next action: cp3 remaining: in-app harness check (add captions from a transcribed item, export .srt), Preview-vs-export frame diff, screenshots planning/app/shots/4925-*.png, stale badge UI, npm run build, then report Result done.
Failing: none
Files in progress (uncommitted): none from this task (other dirty planning/ files pre-existed)

# Task

Status: ready
Id: 4925-CA-K9-timed-track
Release: 1.8.3
Lane: A
Agents: cursor,claude
Model: sonnet
Size: small
Owns: exact allowlist narrowed at checkpoint 1 from the draft's broad set: src/shared/ (timed text mapping, transcript to text-track conversion), src/renderer/ (caption track UI, existing text panels), src/main/render.ts (SRT/VTT output only), matching test/, docs/help/, docs/MAP.md, docs/HANDOFF.md, docs/CHECKLIST.md
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files other than this task, other lanes' active ownership
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/text.test.ts test/textTrack.test.ts plus new caption-timing fixture tests (exact list in checkpoint 1); full npm test and npm run build before the last commit
Depends: 4924-CA-K9-runtime
Output: validated commit SHA(s), actual test output, report planning/reports/4925-CA-K9-timed-track.md
Coverage: K9 (inventory row K9)
Preservation: K9 acceptance in planning/queue-hold/0530-9a09-K9-auto-captions.md (embedded verbatim in the draft) stays binding: captions are editable text-track items, burn in on export or export SRT/VTT, language auto/selected, protected transcripts encrypted under the item's protection.
Source (binding, read first): planning/roadmap/drafts/1.8.3/492004-CA-K9-timed-track.md (full Goal, numbered checkpoints, binding acceptance).

## Goal
Map bounded word/segment transcripts to existing editable timed text and operations; language auto/selected; save/reload/undo, stale analysis invalidation and SRT/VTT output; benchmark CPU/GPU honestly.

## Numbered checkpoints
1. Audit: read TextSpec, timed scripts and the operation registry; narrow Owns; confirm which transcript fields exist. Done when the mapping from transcript segments to text items is written in the report and no existing text behaviour is duplicated.
2. Implement the mapping through the operation layer (undo/redo, assistant-visible), with stale-analysis invalidation and language selection. Done when save, reload, undo and SRT/VTT output fixtures pass and an old project fixture opens unchanged.
3. Verify, document, commit: typecheck, targeted tests, Preview frame compared with the same frame of a real export (pixel difference reported), help page and screenshots under planning/app/shots/4925-*.png; commit `1.8.3 captions: 4925-CA-K9-timed-track ... (Claude)`; STATE updated.

Commit rule: one commit per validated checkpoint on develop; never commit planning drafts; no hand publish/push/tag.
