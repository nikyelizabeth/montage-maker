# QA-1.6.10 report

Agent: Claude
Result: blocked (release gate FAIL: health:check, qa:ui blocking, DAW plugin scope not implemented)
Commit base: 1de54628 (develop). Tree had unrelated uncommitted planning/ + native/audio-service/src/Main.cpp edits on entry; not touched.

## Verdict: FAIL. Do not run PREP/R-release-1.6.10.

### Release blockers (section 13 list)
| Blocker | Result |
|---|---|
| Recording loss | `npm run drill:crash`: 175 cases, 168 crashes injected, 0 failures (recording: 25 cases). No loss found. |
| Data/corruption | `npm run drill:restore`: 2 pass, 0 fail (plain + sealed backups restore with identical hashes). |
| Encryption leakage / plugin security / corrupt blob | Covered by full `npm test` (3 skipped are pre-existing). Plugin hosting itself is not in this build, see below; hostile-plugin and state-blob gates cannot be exercised on code that does not exist yet. UNTESTED. |

### Commands run (real output)
| Command | Result |
|---|---|
| `npm run typecheck` | pass (no output) |
| `npm test` | tests 3884, pass 3881, fail 0, cancelled 0, skipped 3 |
| `npm run build` | pass (electron-vite, main/preload/renderer built) |
| `npm run audit:release` | OK: 0 production vulns; no npm ffmpeg binaries in dist |
| `npm run bench:budgets` | "25 metrics, 5 unmeasured, 0 failing" (most metrics "missing": no recorded measurements on this machine; not a regression) |
| `npm run drill:restore` | 2 pass / 0 fail |
| `npm run drill:crash` | 175 cases, 0 failures |
| `npm run health:check` | **FAIL**: `src/main/browser.ts::act#1` complexity 206 -> 215; `src/renderer/src/components/BrowserView.tsx::BrowserView#1` 65 -> 67. 7 cycles, 2 boundary violations, 54 high-complexity fns, duplication 0.46% all equal baseline. Almost certainly from lane B commit babcd1e4 (Browser app menus DOM Popup). Baseline NOT updated (would weaken the gate). |
| `npm run qa:ui` (pr matrix, full) | **FAIL**: 731 checks, 717 pass, 9 fail, 5 untested, 3 blocking. Full report: planning/reports/qa-ui-1.6.8.md. test/ui/baselines left clean. |
| `npm run build:native` / `test:native` | NOT RUN this session (hardware wrapper hw.ps1 not exercised). Native audio-service has an uncommitted edit in `native/audio-service/src/Main.cpp` not mine. UNTESTED. |
| smoke start of built app, in-app DAW checks (E2/E4/E5/E6/E7/E9) | NOT RUN, see below. |

### qa:ui failures (copied from qa-ui-1.6.8.md)
| Sev | Check | Detail |
|---|---|---|
| high | driver: browser real OS clicks (menus + page pill + account + All bookmarks) | `pageOk: false`, rest true. Same area as babcd1e4. |
| high | visual profile-hc-1920x1080@100 | 4.45% differ (limit 2%) |
| high | visual profile-hc-1920x1080@150 | 4.31% differ (limit 2%) |
| medium | visual music-light-1366x768@100 | 0.44% (limit 0.2%) |
| medium | visual music-mirage-1366x768@150 | 0.36% |
| medium | visual profile-mirage / profile-light @1920x1080 @100 and @150 | 0.86-1.04% |
| medium | untested: login, live, capture, image, documents | feature not present in this build |
The profile-* rows look like fixture/baseline drift rather than a product bug, but I did not refresh them (rule: never refresh a baseline to make an unexplained diff pass).

### Scope criteria (DAW plugins) : status
Queue still contains the 1.6.10 plugin tasks as not done: 3530a (E3a2 effect inserts in service), 3530b (E3c LPAC load), 3530c (E3b instruments/MIDI), 3540a (E4a state host + slot UI), 3550a (E5a editor surface), 3520c (E2c trusted scan), 3554/3554n (macOS publish, mixer plugin manager). So plugin hosting, state restore, scan-failure survival, detached editors across monitors, latency (E6), automation accuracy (E7) and time stretch (E9, queued in 1.6.11) are **unverified: not implemented**, not failed. No mock marked complete. `docs/DAW-FEATURE-MATRIX.md` unchanged (no status change to record).
Journeys 2, 6, 7: covered only indirectly by unit tests and qa:ui; no dedicated journey run this session. Platform: Windows only; macOS AU, Linux LV2, CLAP, Linux/macOS CI artifacts: unverified (no runner).

### Reviewers
`qa-engineer` / `senior-engineer` not consulted: verdict is already FAIL on objective checks; a review adds nothing until the blockers are fixed. Re-run them in the re-QA.

### Follow-ups
Queue file planning/queue/3511y9a-FIX-QA-1.6.10.md (fix health:check complexity + browser page-pill driver check, triage profile-* baseline rows), then re-run QA as QA-1.6.10b. Open question for the manager: 1.6.10 scope in the QA text lists plugin tasks that are still queued; either they run first or the gate scope must be cut (owner decision on gate scope, not mine).
