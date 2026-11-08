Task: AI-D1a · Result: done

Changes:
- `src/shared/models.ts` (new): manifest types, `validateManifest`, `isAllowedModelUrl` (https, exact hosts, `*.hf.co`/`objects.githubusercontent.com` only after a redirect), `isPinnableUrl`, `unpinnedFiles`; `MODELS` is empty until E1/L1 add real entries.
- `src/main/models/download.ts` (new): pure-Node streaming downloader (every redirect hop checked, max 5, `.part` + SHA-256 while streaming, size cap, disk check x1.2, `.part` cleanup, cancel, `verifyModelFile`, `modelsRoot` with `MM_MODELS_DIR`, `MM_MODEL_PIN` pin route with x-linked-etag cross-check, `writePin`). Empty hash/size refused outside a pin run.
- `test/models.test.ts` (new, 13 tests).
- `docs/HANDOFF.md` (Completed + Verification log), `docs/CHECKLIST.md` (new AI section), `docs/spec/2026-11-02-ai-plan.md` (new section 9 "Changes during build").
- `planning/app/checks/ai-d1a-pin.mjs` (gitignored): real-CDN pin check.

Commits: 5c603b7 AI: D1a: model manager core (manifest, hardened downloader, pin route)

Checks: `npm run typecheck` clean. `test/models.test.ts` 13/13 pass. Full `npm test`/build not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Real-CDN check ran as plain node (`node planning/app/checks/ai-d1a-pin.mjs`), not in the app window: the downloader has no Electron dependency and there is no IPC before D1b. Noted in plan section 9.
- Probe file: 450 KB LFS file of `hf-internal-testing/tiny-random-bert` (commit f171d7ba…); SHA-256 = x-linked-etag = API oid (083459756ab4…). Pin in `planning/app/pins/ai-d1a-probe.json`. Not a model pin.
- Non-LFS Hugging Face files can't be pinned; GitHub digests compared by hand.
- Machine-folder path decision left to D1b.

In-app checks: none in the app window; real-CDN pin check passed via node.

Manual checks needed: none.
