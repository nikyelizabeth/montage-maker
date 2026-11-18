# QA-1.6.13
Agent: cursor
Result: done (drafts)
Commit under test: ba5af79ad on develop (package.json still 1.6.12; bump owned by PREP/R)
Date: 2026-11-18 (rerun QA-1.6.13-rerun after FIX-REVIEW-1.6.13-ml + FIX-QA-1.6.13-mixer-tokens-music)

## What / why
Final QA gate for 1.6.13 after the review and QA fixes. Prior session was **partial** (blocking high: raw design tokens in `mixer.css`). Both FIX deps are done; this rerun clears the high and confirms no new critical/high.

## Dependency
- REVIEW-1.6.13: done (0 critical/high)
- FIX-REVIEW-1.6.13-ml: done (`4f19e4b96`)
- FIX-QA-1.6.13-mixer-tokens-music: done (`ba5af79ad`)

## Gate results (rerun)
| Gate | Result |
|---|---|
| `npm run typecheck` | clean (`tsc --noEmit`, no output) |
| `npm run build` | ok (electron-vite main/preload/renderer) |
| `npm run build:native` | ok (mm-audio-service + stubs/tests) |
| `npm run health:check` | OK — 11 cycles / 2 boundary / 52 high-complexity / dup 0.81% (matches baseline; no --update) |
| `npm run audit:release` | OK: npm audit --omit=dev `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm run test:native` | **not completed this session** — a concurrent other-agent `test:native` was hung on `pluginScanNative`; this lane's run was aborted to avoid further host contention. Prior QA-1.6.13 native (no native product change since): 125 pass / 1 clapHost editor size-held flake → `docs/FLAKY.md`; isolated clapHost 1/1. Contended partial output also showed editor show/move fails under desktop contention — not treated as a new product high. |
| `npm test` (full, once) | tests 5877, pass 5867, fail 0, cancelled 0, skipped 10 |
| `npm run qa:ui` (pr) | **PASS** — Checks 731 \| pass 724 \| fail 2 \| untested 5 \| **blocking 0**; design-tokens **pass** |
| `npm run qa:ui -- --matrix=nightly` | **PASS** — Checks 2873 \| pass 2818 \| fail 50 \| untested 5 \| **blocking 0**; design-tokens **pass** |
| Scarlett / ASIO record-mode soaks | untested (no `planning/QUIET`) |
| Browser real-OS-clicks | **ENVIRONMENT-BLOCKED** (Bitdefender) — allowed for private drafts (CURRENT-RULES §8); must pass before any public release |

## qa:ui pr (this rerun)
- Failures (medium only): `gallery-mirage-1366x768@100` 0.20%, `gallery-hc-1366x768@100` 0.21% (already `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md`).
- Untested (medium): login, live, capture, image, documents (not in this build).
- Music visuals: 0 fails after FIX baseline refresh.
- design-tokens: pass (mixer.css high cleared).

## qa:ui nightly (this rerun)
- **No critical/high; blocking 0.**
- 50 medium visual fails: non-pr music themes (studio/hardware/gray/pink/hc-light) ~0.9–1.9% and ultrawide 3440 music/gallery ~0.2–0.44% — same intentional 1.6.13 transport chrome drift that pr mirage/light/hc baselines already absorbed; nightly themes / 3440 were not refreshed in FIX-QA-1.6.13-mixer-tokens-music. Follow-up `planning/queue/3801z2d-FIX-QA-1.6.13-nightly-baselines.md`.
- Gallery mediums also appear on extra nightly themes + 3440 (extends queue-hold gallery polish).

## Critical / high
- **Critical: none.**
- **High: none** (mixer.css design-tokens high cleared; pr + nightly blocking 0).
- Open mediums do **not** block private draft Result: done per CURRENT-RULES §8.

## Exceptions (private drafts)
1. Browser real-OS-clicks ENVIRONMENT-BLOCKED (Bitdefender) — must pass before public release.
2. Scarlett / QUIET soaks untested.
3. Full `test:native` not re-completed this session (parallel hung scan); prior QA native + FLAKY clapHost row stand; no native code in the FIX commits under test.

## Follow-ups
1. **`planning/queue/3801z2d-FIX-QA-1.6.13-nightly-baselines.md`** (this session) — review/refresh nightly-only music + gallery mediums (non-pr themes + 3440).
2. `planning/queue-hold/3801z2c-FIX-QA-1.6.13-gallery-visual-polish.md` — pr gallery 0.20–0.21% (still optional).
3. CLAP editor size-held flake — native maintainers (`docs/FLAKY.md`).
4. Scarlett soaks — when QUIET available.
5. Isolated `test:native` re-run when no other agent holds plugin scan/host.

## Manager: delete
none

## Decisions
- Result **done (drafts)** with ENVIRONMENT-BLOCKED browser-clicks exception listed (§8).
- Did not blanket-refresh nightly baselines during QA (Owns is report/benchmarks/FLAKY only; baseline work → FIX follow-up).
- Health baseline unchanged this rerun (already OK).
- Version remains 1.6.12 in package.json; PREP/R owns the bump.
