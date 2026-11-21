# REVIEW-1.6.20
Agent: claude
Result: done

## Dependencies
All 1.6.20 work is now on develop: COLOUR-C1..C4, NF3-detect, NF3-apply, AE-manifest (merges a0dc7be3e, 39498797d, 4204d6ec6) and AE-download (bb141132d; `activateVerified` is in `src/main/models/download.ts`). UIREVIEW-COLOUR-C1 failed (3 medium); its fix FIX-COLOUR-C1-review is merged in a0dc7be3e. No separate UIREVIEW-COLOUR-C1-fix report exists. The UI review cap (one fix round) applies; I did not re-review visuals. Remaining UI polish goes to the visual polish v5 hold.

## Evidence (develop @ c571f0665, this session)
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- `npm test`: tests 6421, pass 6411, fail 0, cancelled 0, skipped 10.
- `npm run build`: electron-vite built main, preload and renderer without errors (two pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- Not run here: `test:native`, `qa:ui` (QA-1.6.20 gates).

## Scope read (security first)
`src/main/models/download.ts`, `src/shared/models.ts` (URL policy, enhance catalogue), `src/main/library/sceneDetect.ts`, `src/shared/colour/lookPaste.ts`, `src/shared/colour/lookPreset.ts`, and `protectedPaths.ts` for the FFmpeg protocol whitelist. Other 1.6.20 files (colourMatch, sceneApply, wheels/curves/scopes UI) were covered by their passing tests only, not read line by line.

## Findings
| # | Severity | Area | Finding | Action |
|---|---|---|---|---|
| 1 | medium | lookPreset | `effects` in a preset is deep-cloned (`JSON.parse(JSON.stringify)`) with no schema clean, and applied to a clip as-is. A hostile or corrupt AppSettings preset can put arbitrary JSON into `clip.effects`. Path and cube-lattice leak checks still run. | Deferred: queue FIX-REVIEW-1.6.20-ml to pass `effects` through the existing filter-stack cleaner on both load and apply. |
| 2 | medium | model catalogue | Real-ESRGAN weights licence says "training-data confirmation open (#1015/#1016)". The entry is pinned and user-initiated only, but is downloadable now. | Already tracked in the legal packet; no code change. Keep the pack out of default and marketing until the owner clears it. |
| 3 | low | download | `cleanPartFiles` is exported but has no caller. A cancelled download leaves `.part` and `.verified` files until the next attempt, unless the model remove path deletes the whole folder. | Include in FIX-REVIEW-1.6.20-ml: call it on reset, or confirm remove deletes the folder. |
| 4 | low | AE consumers | Enhance jobs are not built yet. `verifyModelFile` guards the LLM and ORT runtimes but nothing yet guards the enhance weights at load time. | Requirement for AE-still/AE-video: re-verify size and hash before every load (the folder is user-writable). |
| 5 | low | lookPreset | The leak heuristic drops a preset whose name starts with three numbers (e.g. "1 2 3") and also matches path-like names. This fails safe (preset dropped). | None. |
| 6 | info | resume | A `.part` is re-hashed in full on resume, so a tampered `.part` cannot pass. Ranges are not checked against `Content-Range`, but the final hash and size catch a wrong range. | None. |

Clean: https only, exact hosts, no credentials or odd ports, redirects re-checked per hop (max 5) and role-limited; `unpinned` files refused; size capped; hash verified before an atomic rename with `.prev` rollback; the old verified file is kept until the new one verifies. Scene detect runs through `localArgs` (protocol whitelist, mmenc keys for protected media), is user-initiated, uses the scheduler `index` lane, times out after 10 min, and commits only through `indexGuard` after a cancel/lock check. No GPL code was added: the catalogue is BSD-3 / MIT with code and weights licences recorded. No brand names were found in the files read.

## Critical / high
None open.

## Follow-ups
- Queue FIX-REVIEW-1.6.20-ml (findings 1 and 3) before QA-1.6.20. See planning/queue/.
