Task: AI-L6 · Result: done

Changes:
- `src/shared/assistant/preExport.ts` (new): `checkBeforeExport` (missing media/audio, empty montage, short/long scenes and average pace, Tier 1 loudness, text-box overlap by geometry and approximate timing), `targetAdvice` (YouTube / phone / TV presets mapped to resolution, fps, format, quality; file size via `estimateOutputBytes`), `phraseFindings` / `phraseAdvice`. Pure; changes no project.
- `test/preExport.test.ts` (new): 7 tests.
- `docs/CHECKLIST.md`, `docs/HANDOFF.md` (Completed + Verification log), `docs/spec/2026-11-02-ai-plan.md` (section 9 "Changes during build").

Commits: 8839da2 AI: L6: pre-export checks and settings advice

Checks: `npm run typecheck` clean. `test/preExport.test.ts` 7/7 pass. Full `npm test` / `npm run build` not run (L6 is not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Same shape as L5: logic and tests only. No panel or export-dialog entry point and no model phrasing call (the row says the LLM only rephrases). Noted in plan section 9 as the follow-up.
- File size uses the export dialog's `estimateOutputBytes`, not the batch estimator (that needs a full `BatchWorkload`).
- Text-overlap timing is approximate (start + span, scene bounds); schedules and repeats are not replayed.
- Preset numbers (e.g. TV = 3840x2160 HEVC high, -23 LUFS) are my defaults per the plan's "defaults" rule; the owner may want to change them.

In-app checks: none (no UI).

Manual checks needed: none yet; nothing is reachable in the app until the follow-up wiring.
