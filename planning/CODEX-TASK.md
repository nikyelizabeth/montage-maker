## STATE (updated 2026-11-21 by claude)
Last commit: see git log (IMG-core commit)
Done: IMG-core cp1-3 shell/export/hand-off request/help (partial: entry points, real-sharp test, shots -> 1400a10b)
Next action: runner promotes 1400a10b-IMG-core-evidence.md
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: IMG-core
Release: 1.7.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IMG-contract
Owns: Image Studio shell + `imageStudio` (or contract-chosen) flag; studio page registration; open/view stills via existing `images`/Library path; basic PNG/JPEG/WebP(/TIFF if already licence-clean) export without rewriting originals; Edit-in Image Studio handoff from Library/Player/Capture using existing handoff; help docs/help/image/*; tests; narrow symbols at activation from IMG-contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; second image pipeline; full layered VDM; GPL/AGPL codecs; Lensfun; purchases; network AI; docs/automation/exposed-commands.json; decoy allowlists that open new image channels
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/image-studio*.test.ts (create or map at checkpoint 1); protected-path / encryption tests never quarantined; full npm test + build before final
Patent: none (still I/O only)

# Goal
Ship Image Studio **core shell**: feature flag, studio entry, open stills through the existing decode path, non-destructive project/Library linkage, basic export that never overwrites originals, and â€œEdit in Image Studioâ€ handoff. Stay dark until real. **Extend â€” never fork.**

# Acceptance
- Flag dark by default; when on, Image Studio appears in the shared studio/page selector (left) only â€” no second selector.
- Opening a still uses existing `images`/Library; protected media stays encrypted; decoy sessions denied new image channels.
- Export writes a **new** file; originals never modified; format fields additive + `requires-features`.
- Handoff reuses `src/shared/handoff.ts` (or successor named in contract); no fake round-trip.
- Help + harness shots (desktops 2/3/4); unfinished layer/AI controls stay dark/deferred.
- Nothing in exposed-commands.json.

# Done when
Targeted tests quote real output; typecheck green; final full test/build before last commit; help/shots present; flag-off leaves UI dark.

# Checkpoints
1. Audit IMG-contract ledger; name Owns/tests/fixtures; flag + page registration plan. Done when no verified work repeated.
2. Implement smallest shell + open + export + handoff slice. Done when acceptance tests quote real output.
3. Help/shots + typecheck + targeted + final full test/build.

# Manager rules (1.7.2 Image Studio)
- Non-destructive edits; originals never modified; project/Library format changes additive only (optional fields + requires-features); no destructive migrations.
- Metadata privacy: stripping/redacting EXIF/GPS on export is opt-in-clear and tested; protected profiles never leak plaintext to disk.
- RAW/codec libraries: MIT/BSD/Apache only (LGPL only dynamically linked); no GPL/AGPL; no purchases; no Lensfun until the owner's LEGAL-lensfun decision (defer).
- No network calls; AI features only on user opt-in with local models (downloads only on opt-in).
- Large-image budget: memory/time budgets with tests; no UI freezes on the main thread.
- UI follows approved mockups' design intent; on-screen test windows on desktops 2/3/4 only.
- Nothing added to docs/automation/exposed-commands.json; decoy sessions must not reach new image channels.

# Manager decisions
- Slim shell only â€” no full VDM layer tree in this Id (deferred).
- Codec list = already-shipped licence-clean still formats; hide anything not clean.
