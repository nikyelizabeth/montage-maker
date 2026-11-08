Task: AI-E1 · Result: done (worker not yet run inside a real Electron utilityProcess; see open questions)

Changes:
- `src/shared/models.ts`: pinned manifest entry `clip-vit-b32-q` (vision + text ONNX, vocab.json, merges.txt; 155 MB; HF commit 6b7c5237...).
- `src/main/index/clipTokenizer.ts`: pure CLIP BPE tokenizer. `clipTensor.ts` / `clipImage.ts`: 224 px preprocessing (sharp only in main).
- `src/main/index/embedCore.ts`: `ClipEngine` (in-memory hash re-verify, unit 512-d vectors) and worker message types. `worker.ts`: utilityProcess entry, 60 s idle exit, no media paths.
- `src/main/index/embedService.ts`: main-side API (`embedImage/embedPixels/embedText`, `stop` = kill then await exit, `stopThen`, timeout, blocked while locked or in decoy, security-log events). `embedMain.ts`: Electron fork via `worker?modulePath`.
- `src/main/index.ts`: creates the service; stopped on lock and in `shutDown`. No IPC reaches it yet.
- `test/clipEmbed.test.ts` (new, 14 tests). Docs: plan section 5 (measured values) and 9, HANDOFF (Completed, Verification log, Unresolved issues), CHECKLIST, SECURITY.md.

Commits: 91fcb9c AI: E1: index worker and CLIP embedding API

Checks:
- typecheck clean. `clipEmbed.test.ts` 13 pass / 1 skipped (real-vocabulary ids, covered by the measurement script), `models` and `ortRuntime` tests pass.
- Full `npm test`: 1028 pass, 0 fail, 1 skipped. `npm run build` ok; the worker chunk has no sharp or electron (a first build did require sharp; fixed by splitting `clipTensor.ts`, then `clipEmbed` re-run).
- Measurement `planning/app/checks/ai-e1-measure.mjs` (real downloads, real model): 5.86 items/s CPU (gate 5, passed, so D16 not triggered), cold start 1.5 s (gate 5 s), peak 645 MB (gate 600 MB, missed), mean Recall@10 0.87 on a colour-labelled synthetic set, token ids match known CLIP ids, kill-then-await order proven. Numbers are in plan section 5.

Agent findings: none consulted.

Deviations / open questions:
- vocab.json and merges.txt are non-LFS files with no x-linked-etag. Pinned by cross-check against the git blob id from the tree API (`ai-e1-pin-tokenizer.mjs`). They need human review before release, like the ONNX pins. The tokenizer uses vocab+merges instead of tokenizer.json (same data).
- The measurement ran the real `worker.ts` as a node child process, not inside Electron's utilityProcess (no IPC reaches the service yet, and unattended runs cannot set env for the app). Untested: the `worker?modulePath` bundle starting under Electron. Suggest E2b-1 includes this check.
- DirectML not available (RT1). Memory gate missed by ~45 MB (model bytes held twice during init); could be trimmed later.
- Recall could not use "a person" or "sky": the test media are synthetic colour images. Natural-photo recall is unmeasured. `dist` installer size not measured (delta is ~0: files are downloaded at run time).

In-app checks:
- Model manager lists `clip-vit-b32-q` as `missing` (pinned), not `unpinned`: pass. `planning/app/shots/ai-e1-01-models.png` (looked at by eye: only the first-run setup dialog is visible; the model list came from the `models.status()` result printed by the check).

Manual checks needed:
- Download "Search model" through the dialog on a real profile once it is wired (E2b); confirm the worker starts and a search embeds.
- Compare the pinned hashes (CLIP files and the ort runtime) against an independent source before release.
