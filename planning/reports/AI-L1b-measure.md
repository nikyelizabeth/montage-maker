Task: AI-L1b-measure · Result: done

Changes:
- docs/spec/2026-11-02-ai-plan.md: section 5 "L1" now holds the measurements (replaces "pending").
- src/shared/models.ts: no change needed; `LLAMA_EXTRACT` already equals the real listing of both verified zips (checked against the output of ai-l1b-fetch.mjs).

Commits: f73eee4 AI: L1b: measurements

Checks: typecheck clean; test/models.test.ts 16/16 pass. Full npm test / build not run (not the last commit of a stage).

Measurements (Qwen3-4B-Instruct-2507 Q4_K_M, production LlamaServer, 50 tokens x2):
- Model download: first attempt, hash OK, 27 s. Both zips OK.
- Vulkan: 133 / 150 tok/s, prompt 25 (cold) / 866 tok/s, cold start 9.4 s, working set 2.7 GB.
- CPU: 7.8 / 6.8 tok/s, prompt 44 / 46, cold start 8.1 s, working set 5.4 GB.
- Server pid gone after stop(); after SIGKILL of the host the watchdog removed the server (pid 52620 not alive).

Deviations / open questions:
- VRAM not measured (tasklist shows host RAM only).
- The CPU run and the orphan run were started in parallel, so CPU numbers may be slightly low.
- Idle and lock stops not exercised separately; they use the same stop() path.
- Download was run with the production downloader via the node script (background, polled), not through the app UI.

In-app checks: none
Manual checks needed: none
