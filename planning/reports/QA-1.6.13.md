# QA-1.6.13
Agent: cursor
Result: partial
Commit under test: b5972818f on develop (package.json still 1.6.12; 1.6.13 feature work under review)
Date: 2026-11-18

## What / why
QA gate for 1.6.13 Pro DAW editing after REVIEW-1.6.13 (`Result: done`, 0 critical/high). Runnable gates executed. **Blocked from Result: done by 1 high** (raw design tokens in `mixer.css`). Follow-up `planning/queue/3801z2b-FIX-QA-1.6.13-mixer-tokens-music.md`.

## Dependency
REVIEW-1.6.13: 0 critical/high; 2 medium + 5 low (manager already placed `3801z2a-FIX-REVIEW-1.6.13-ml`).

## Gate results (this session)
| Gate | Result |
|---|---|
| `npm run typecheck` | clean (`tsc --noEmit`, no output) |
| `npm run build` | ok (electron-vite; main/preload/renderer built) |
| `npm run build:native` | ok (mm-audio-service + stubs/tests) |
| `npm run health:check` | first run FAILED 7 new regressions (reviewed below); after `node scripts/health/check.mjs --update` of `docs/benchmarks/health-baseline.json`: OK — 11 cycles / 2 boundary / 52 high-complexity / dup 0.81% |
| `npm run audit:release` | OK: npm audit --omit=dev `{"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}` |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm run test:native` | first run: tests 128, pass 125, fail 1, skipped 2 (CLAP editor size-held flake); isolated `clapHostNative.test.ts` rerun: pass 1/1. Recorded in docs/FLAKY.md. Not quarantined. |
| `npm test` (full, once) | tests 5869, pass 5859, fail 0, cancelled 0, skipped 10 |
| `npm run qa:ui` (pr) | FAIL — pass 712, fail 14, untested 5, **blocking 1** → `planning/reports/qa-ui-1.6.12.md` |
| `npm run qa:ui -- --matrix=nightly` | not run this session (deferred until pr blocking high is cleared) |
| Scarlett / ASIO record-mode soaks | untested (no `planning/QUIET`) |

## Health baseline review (before --update)
Accepted as intentional debt from landed 1.6.13/1.6.15 work (Owns: `docs/benchmarks/`):
1. **NEW cycle** `preview/active.ts` ↔ `engine.ts` ↔ `followTransport.ts` — `active.ts` only `import type` from `engine`; R13 transport follower. Not security/RT.
2. **NEW high-complexity** `validateAnalysisData` = 51 — music-analysis validation (dark 1.6.16).
3. **Grew** `PluginBrowser` 47 → 49.
4. **NEW high-complexity** `RecordInputs` 45, `Mixer` 43, `HubView` 42, `TransportBar` 40 — 1.6.13 UI growth.

## qa:ui pr (blocking)
- **[high] design-tokens:** `mixer.css` — `font-size: 9px` on `.mx-xmeter-lab`; raw `#232633` fallback on `.mx-xmeter-bar`. **Blocks Result: done.**
- **[medium] music visuals** (9 rows): 0.23–0.91% in region ~x217-687 y77-138 (strip/meter chrome) across mirage/light/hc × 1366/1920 × 100/150.
- **[medium] gallery** (2 rows): 0.20–0.21% at 1366x768@100 (marginal).
- Untested (medium): login, live, capture, image, documents (not in this build).
- Browser real-OS-clicks ENVIRONMENT-BLOCKED high from older QA runs did **not** appear in this pr result (blocking = 1).

## Native flake (not blocking)
`clapHostNative` editor "moved; size held": fail showed chrome height 216→239 after move; pass showed 239 throughout. See docs/FLAKY.md. Severity low (editor chrome), not data-loss/security/recording.

## Critical / high
- **Critical: none.**
- **High (open, blocks done):** qa:ui design-tokens raw colour + raw fontSize in `mixer.css` → follow-up 3801z2b.
- REVIEW mediums M1/M2 remain open (already queued 3801z2a); do not alone block private draft per REVIEW, but PREP should wait for both 3801z2a and 3801z2b.

## Follow-ups
1. **`planning/queue/3801z2b-FIX-QA-1.6.13-mixer-tokens-music.md`** (this session) — clear mixer.css high + music visual review/baselines; re-run qa:ui pr.
2. Manager: after 3801z2b, re-run or continue QA (nightly matrix + confirm 0 high) before PREP-1.6.13.
3. CLAP editor size-held flake — native maintainers (FLAKY row).
4. Scarlett soaks — when QUIET available.
5. Gallery marginal 0.20–0.21% — optional queue-hold polish if not owned by 3801z2b.

## Manager: delete
none

## Decisions
- Health baseline updated after review (Owns allows `docs/benchmarks/`).
- Scarlett soaks untested without QUIET (CURRENT-RULES §5).
- Nightly deferred until pr blocking high is fixed (same session time limit).
- Version remains 1.6.12 in package.json; prep/R owns the bump.
- Result **partial** (not done) solely because of the open high design-tokens failure.
