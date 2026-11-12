# v2 / 05 — GitHub Projects / CI / testing (staged)

Base: replan `06`–`08`, `07` hardware. Staged per `STAGES.md` — **one major system change per stage**, evidence before the next.

## 1. Stage map (private development)

| Stage | Change | Status intent |
|---|---|---|
| 0–1 | Scorecard, task lint, qa:ui sharding design, lane-B bottleneck patch proposal | Tooling / evidence |
| 2 | Apply runner patch permanently; RULES-CORE split; archive far-future PLAN copies (never delete) | After Stage 1 evidence |
| 3 | GitHub Actions on; short-lived `agent/*` branches + PRs; CODEOWNERS / branch protection | Needs owner credentials (O-6) |
| 4 | Issues/Projects shadow → switch authority | Owner sign-off |
| 5 | Public-release prep | **INACTIVE** (see `07`) |

## 2. CI target (when Stage 3 on)

- PR: typecheck, build, sharded `npm test`, native null-device, boundary/MAP, task-lint, audit/licence allowlist.  
- Nightly: qa:ui broader matrix, packaging smoke, project corpus.  
- Self-hosted (owner PC): QUIET soaks, GPU encode, real journeys — **never** claimed from hosted runners.

## 3. Hardware QA (private)

- Official interface: **Focusrite Scarlett 2i2** (inventory 3462i0; plan 3488). **No interface purchase.**  
- Identify generation + driver each run; never change drivers/firmware/settings without owner approval.  
- Real-device results decide audio-engine work — do not retune the engine only to improve synthetic benches.  
- Contaminated (non-QUIET) soaks are invalid.  
- AMD/Intel GPU and extra-device coverage still need volunteer testers (O-9) before broad compatibility claims — present options before any spend.

## 4. GitHub Projects

Phased: queue files remain authoritative until shadow mode validates. One authoritative source at each stage (O-7). Lane C may draft Project field mappings in docs; runner/queue authority switches only with owner sign-off.
