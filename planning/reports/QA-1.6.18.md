# QA-1.6.18 report
Agent: Claude
Result: partial

## Journey status (first)
`npm run journeys`: stage 1 pass 3/3, stage 2 pass 17/17, stage 3 pass 8/8, stage 4 pass 22/22, stage 8 pass 17/17 (45/45 + 22/22 + 58/58 checks). Reference production 58/58 checks. No regression.

## Checkpoint 1: automated suites
| Command | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | tests 6249, pass 6239, fail 0, cancelled 0, skipped 10 |
| `npm run build` | ok (electron-vite, main/preload/renderer) |
| `npm run build:native` | ok |
| `npm run test:native` | FLAKY: run 1 failed plugin_host_test.cpp:223/225/415/530; run 2 failed clap_host_test.cpp:382/399. Both files pass alone (pluginHostNative 1/1, clapHostNative green). Logged in docs/FLAKY.md. Not quarantined. |
| `npm run health:check` | OK: 11 cycles (baseline 11), 2 boundary violations (2), 53 high-complexity (56), duplication 0.78% (0.77%) |
| `npm run audit:release` | OK: 0 production advisories (info/low/moderate/high/critical 0), no npm ffmpeg binaries |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm run journeys` | 45/45, 22/22, 58/58 |
| `npm run qa:ui` (PR matrix) | PASS: 731 checks, 726 pass, 0 fail, 5 untested (login/live/capture/image/documents not present in this build), blocking 0; report planning/reports/qa-ui-1.6.17.md |

Targeted AI/security tests (quoted): search 6/6, vectors+mediaIndex+index-plumbing+ai-settings+rawKeyBan 36/36 (sealed shards, protected vectors encrypted on disk, wrong key/truncation refused, raw `keyFor()/getDataKey()` ban green), cloud 22/22 (endpoint policy refuses SSRF targets; "Test connection needs opt-in"; model list opt-in; saved key never sent to a different address).

## Checkpoint 2: in-app
`hw.ps1 check provider-settings.mjs sf4-search.mjs cx1-search.mjs` exited 1; provider-settings shot Read (planning/app/shots/provider-settings-mirage-1366x768.png): the Online AI panel renders (Use online AI switch off, provider/address/model/key, honest "not offered yet: Switched off"). The check FAILs on its `data-testid` hooks and on Test connection / Refresh models, Saved providers, Remove provider, Ctrl K entry: **those controls do not exist in this develop tree**.

## Findings (ranked)
1. **medium (release-scope / integration gap): three lane-B tasks logged done are not on develop.** `AI-provider-ui` (0c9ba75c6), `AI-provider-ui-ipc` (f89a220c6, fb8c2dde8, 800d6b537) and `CX1-search` (6d53abdaa, b04dca6af, 40c4f4bdd) are in CODEX-LOG-B but absent here: `OnlineAssistantSettings.tsx` has only the 7239fb8cd/1.6.8 form, no `aiProviders`/provider list/Test connection/Refresh models in `src`, no CX1 "Search everything" in `src/renderer`. Their harness checks cannot pass on develop. AI-openai (main-side connection test, model list, opt-in) and SF4-search ARE on develop and unit-tested, but the provider-settings UI for them is not reachable. planning/merge-b has hundreds of CONFLICT-*/FAILED-* records, so integration is not landing these automatically. Not data loss or security; but 1.6.18 notes/PREP must not claim provider UI or federated search until they merge.
2. **low:** at 1366x768 the Settings dialog in the screenshot has the footer (Close) mid-dialog with a large empty dark area below it; qa:ui settings page passed, so likely a harness-window artefact. Not investigated further.
3. **low:** flaky native plugin_host / CLAP editor tests and one unattributed combined-run failure (see FLAKY.md).

## Not run / untested
- Protected-profile AI/search in-app checks, 100/125/150/200% + all-theme screenshots of AI settings/search surfaces, keyboard-only walk: not done. The AI-specific UI (finding 1) is not on develop, so a meaningful run needs the merge first. The qa:ui PR matrix covers Mirage/Light/HC at 100/150 for the existing Settings page only. Nightly matrix not run (tracked, not a gate).
- qa-engineer review: not run (checkpoint 3), deliberately: running it before the lane-B merge would review a tree that is about to change.
- Unrelated dirt left uncommitted by the runs: docs/HEALTH.md, docs/journeys/results/1.6.16.*, 1.6.17.* (generated), docs/FLAKY.md.add (pre-existing untracked).

## Follow-up
`planning/queue/0500z2b-QA-1.6.18b-delta.md` (runs before PREP-1.6.18): after the three lane-B tasks are on develop, re-run the delta (typecheck, targeted tests, full npm test, build, the three harness checks, protected profile, scales/themes, keyboard walk, qa-engineer) and settle Result.
