# REVIEW-1.6.18b

Agent: Claude
Result: partial (task-level review and a security-first pass on the highest-risk CE item done; no commit-by-commit diff read of every CE/UI commit)

## What was reviewed
Basis: each task's own report `Result:` line, the FIX-/UIREVIEW- follow-ups, and a security read of the one CE item that parses untrusted input and touches protected media (`CE-timeline-interchange-xml-otio-edl`). Other CE items were NOT re-read at code level; they rely on their own tests and UIREVIEW verdicts.

Task ids listed as reviewed (report Result in brackets):
- Core logic: CE-audit-design, CE-3pt-core, CE-trim-core, CE-match-frame, CE-match-frame-source-seek-wire, CE-disable-clip, CE-edit-index, CE-marker-export, CE-clip-normalize, CE-keyboard-first (all done).
- UI: CE-3pt-ui, CE-trim-ui, CE-monitors, CE-sync-lock, CE-subclips-ranges (+a/b/1a), CE-generators, CE-credits-roll, CE-waveform-meters, CE-slowmo-conform, CE-burn-in (all done); every UIREVIEW- FAIL has a FIX- task with `Result: done` and a passing re-review, including CE-sync-lock polish (3799a061c).
- Partial, not blockers: CE-jl-cuts (audio-edge drag on the timeline clip not done), CE-help-demo-i18n and CE-help-i18n-extract (help translation tooling), CE-debt (triage only), CE-entry-points-design (owner sign-off held, release does not wait).
- AI/search/Library: LA-controls, LA-discovery, LA-controls-discovery-ipc (done), plus the items covered by REVIEW-1.6.18.

## Findings
| # | Sev | Finding | Status |
|---|-----|---------|--------|
| 1 | low-medium | `interchange:import` read the chosen timeline file with no size limit (a huge file would be loaded fully into main-process memory). | FIXED in `src/main/interchange/ipc.ts`: files over 64 MB are refused with a plain message. |
| 2 | info | Import is safe by design: protected project/encryption refuses import and export; DOCTYPE with SYSTEM/PUBLIC/internal subset refused; network, UNC and `mmlib:` references never touched on disk; paths cannot escape the media root; exports never name protected media. All covered by `test/interchange.test.ts`. | OK |
| 3 | info | GPL models: `src/shared/models.ts` lists only MIT (ONNX Runtime, CLIP, llama.cpp) and Apache-2.0 (Qwen3) entries, and its validator requires a licence and an https licence URL. No GPL/AGPL model or pack in the 1.6.18 sources I checked. | OK |
| 4 | info | No-network-without-opt-in: grep of interchange, trim, point-edit, match-frame, generators, credits and burn-in sources found no fetch/request/net call. Model downloads and cloud calls remain behind the existing consent paths (checked in REVIEW-1.6.18). | OK |
| 5 | low | Carried over from REVIEW-1.6.18: clear the models cache on key revoke (`removeCloudKey` leaves `openai-models-cache.json`); DNS-resolved-IP check for custom endpoints. | Deferred: not done here; neither is a data-loss or key-exposure risk (cache holds model ids and addresses only; custom endpoints are not yet broadly wired). |

No critical or high findings, so no FIX-REVIEW-1.6.18-* file is needed before QA-1.6.18.

## Not done
- Line-by-line review of the CE core logic diffs (trim, 3-point, sync-lock) for edit-math edge cases; QA-1.6.18 should run the full suite and the journey harness for these.
- Checkpoint 3 items (cache clear on revoke, DNS check) deferred as above.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/interchange.test.ts`: tests 22, pass 22, fail 0.
- Full `npm test` and `npm run build` were NOT re-run this session. The last full run (REVIEW-1.6.18) was 6239 pass / 0 fail; this session changed one main-process file by a size check only.
