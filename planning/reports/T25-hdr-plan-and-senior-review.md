Task: T25-hdr-plan-and-senior-review · Result: done

## Changes
- `docs/spec/2026-11-01-hdr-plan.md` (new, committed): HDR plan: measured ffmpeg capabilities, detection, `toSdr` tone-mapping chain and where it applies, cache-key rules, 10-bit HDR export pipeline with a table of every 8-bit/SDR assumption, reference white, encoder/container matrix, preview + HDR sample, estimator, tests, risks, senior-review changes (§7), task breakdown A1–A3, B0–B4.
- `planning/designs/hdr-plan.md` (gitignored): working copy of the same plan.
- `test/hdrSpike.test.ts`: **leftover throwaway spike, untracked, not committed.** Deleting it was refused twice (`rm test/hdrSpike.test.ts`, `git clean -f -- test/hdrSpike.test.ts`). It passes and only adds about 1.3 s to `npm test`. **Please delete it.**

## Commits
- `c02421a` Docs: HDR input tone mapping and opt-in HDR export plan (senior-reviewed)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 485 tests, 485 passed, 0 failed. The count includes the untracked spike test.
- Spike results, run on the bundled binaries with synthetic PQ and HLG clips:
  - ffmpeg is 6.1.1, with `zscale` and `tonemap`. There is no `libplacebo`, no GPU tone mapping, and no `bt2390` tonemap operator.
  - **ffprobe is 4.0.2.** It reads the colour tags and the HDR10 side data, but not Dolby Vision records.
  - Today's chain on PQ and HLG: white comes out at 143 instead of 235, and red loses saturation. The bug is confirmed.
  - zscale (npl=203) → `tonemap=mobius` lands mid-grey exactly at 117, red at 62/105/206 (SDR original 65/100/212), and rolls white off to 201.
  - Tone mapping costs about 10× the filter time.
  - These all ran and kept the colour tags: libx264 High 10, `hevc_nvenc` Main10 (the GPU is present), libaom-av1 10-bit, ProRes, and `concat -c copy`.

## Agent findings (senior-engineer)
Verdict: proceed with changes. Part A is sound; part B needs a spike first. All blockers were folded in (§7.1–7.4):
- Cache cleanup must delete both the old and the new thumbnail and proxy keys.
- Lanes are joined by stream copy, so `toSdr` outputs untagged frames, and a mixed-lane test is added.
- The SDR goldens move to A1.
- Colours become a required planning-context field, so the estimator and benchmark paths get them too.

Accepted (§7.5–7.11):
- Protected items are probed once from one local copy.
- No probing on the thumbnail and proxy hot path.
- Proxies move into A2, together with the hover and Split players.
- SDR sources stay 8-bit until the end of their segment.
- Parameter colours (pad, xstack fill, fades) get their own handling.
- A B0 spike comes first, and the setting stays hidden until B4.
- The dialog notes that switching HLG/PQ re-renders everything.

Deferred (§7.12): the estimator mispredicts cache hits for protected HDR items.

## Deviations / open questions
- The task says "for 1.3.0", but 1.3.0 is already released, so the plan targets the next release.
- **Split/Trim policy needs a decision** (§2.1). The plan keeps HDR in precise re-encodes when the codec can carry it, and tone-maps only for codecs that can't (8-bit only). Is that right, or should Split/Trim always output SDR?
- **Format choices to confirm:**
  - HLG as the default HDR transfer.
  - H.264 and VP9 refused in HDR mode.
  - PQ on NVENC only if B0 proves the HDR10 metadata is written.
- Not supported, and said so in the UI: Dolby Vision profile 5 and HDR photos.
- HANDOFF and CHECKLIST were not updated (the task didn't ask).

## In-app checks
none (docs-only task)

## Manual checks needed
- Delete `test/hdrSpike.test.ts`.
- Decide the Split/Trim policy and confirm the format choices above.
