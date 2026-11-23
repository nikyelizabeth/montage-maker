## STATE (updated 2026-11-22 by Claude)
Last commit: (see git log) VAR-core: variations overlay + resolver + shared conflicts + sealed persistence
Done: checkpoints 1-3
Next action: none (task done; report at planning/reports/VAR-core.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: VAR-core
Release: 1.8.4
Lane: A
Model: sonnet
Agents: claude
Size: large
Overlap-ok: yes
Depends: VAR-contract
Owns: src/shared/variations/ (new: model.ts, resolve.ts, store types, README.md); src/shared/conflicts/ (new shared conflict model + README); src/main/variations.ts (new â€” persistence via existing projectFile/storage seals only); test/variations*.test.ts test/conflicts*.test.ts; docs/MAP.md if regenerated; planning/reports/VAR-core.md
Must-not-touch: renderer UI (VAR-UI-manager); export dialog UI (VAR-export-recipes); branches UI; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; crypto/keyring internals; destructive migrations; second snapshot store
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/variations*.test.ts test/conflicts*.test.ts (+ existing projectFile/snapshot tests if touched); full npm test + build before final if last A feature of stage or CSS/tokens touched
Patent: none

# Goal
Ship **pure + sealed variation core**: overlay types, per-item inherit/override flags, stable item ids, `resolveVariation(master, overlay) -> effective project` shared by preview and export, encrypted additive persistence inside the project file, master propagation with preserved overrides, and the **shared conflict model** (also used by BRANCH-*). Fold old 4968/4970/4972 (+ drafts 496003â€“006/008 model parts). Extend project format optionally â€” never fork a second project engine.

# Acceptance
- Kinds as data: youtube-16x9, vertical-9x16, square-1x1-teaser, lyric-video, clean-version, custom.
- Inherited items follow master; overridden keep override; removed master item drops unless overridden; clean-version exclusions omit items; deterministic resolve (same input â†’ byte-identical JSON); large-project bound documented.
- Unknown fields round-trip; old projects without variations open unchanged.
- Protected: overlays/conflicts sealed at rest; no plaintext/shared cache; decoy isolation.
- Propagation raises conflicts when master changes an overridden item; resolutions are explicit ops (never auto-overwrite); undoable.
- Kill/lock mid-write leaves project loadable/unchanged (test).
- README + MAP: public interface, allowed deps (no Electron/React in pure core).

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for resolver/store/propagate closed.

# Checkpoints
1. Audit VAR-contract + storage/projectFile; confirm Owns disjoint from UI/help. Done when patch plan written.
2. Implement model + resolver + conflict model + sealed store + propagate. Done when acceptance fixtures pass.
3. Typecheck + targeted tests; MAP/README; commit.

# Manager rules (1.8.4 Linked variations + branching)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; never delete/overwrite existing project, version, or key; protected projects never write plaintext.
- No network calls or paid services; no GPL/AGPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; video-only projects never start the audio service; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.4.

# Manager decisions
- Merge 4968/4970/4972 into this Id; one resolver for preview/export; shared conflicts package owned here.
- Sources shared by reference; originals never modified; media never duplicated for variations.

## Manager notes
- Apply every item under "Must-fix before VAR-core / BRANCH-core code" in planning/reports/VAR-contract.md (migrate passthrough + requires stamp, no PROJECT_VERSION bump, no write-on-open; resolver ephemeral; export pin; override keys follow id remaps; fail-closed refs; v1 = main arrangement only). Never delete or overwrite an existing project, version or key.
