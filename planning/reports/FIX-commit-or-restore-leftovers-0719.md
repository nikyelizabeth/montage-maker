# FIX-commit-or-restore-leftovers-0719
Agent: cursor
Result: done

## What / why
Develop still had uncommitted R14-anchor-ui wiring after docs were committed in FIX-commit-or-restore-docs-leftovers (91cb2b7e3). That blocked lane-b merges and DEVBUILD-NOW. Diffed each Owns file; committed intended leftovers; restored the unreviewed screenshot.

## Per file

| File | Action | Why |
|------|--------|-----|
| `src/renderer/src/App.tsx` | **commit** | Wires `music.clipAnchor` → `focusClipField('insp-clip-anchor')` (R14-anchor-ui; command already in registry) |
| `src/renderer/src/components/music/MusicInspector.tsx` | **commit** | Inspector Clip `Select` Anchor (`insp-clip-anchor`) calling `clipAnchorCommand` (R14-anchor-ui) |
| `src/renderer/src/components/music/focusFields.ts` | **commit** | Allows `insp-clip-anchor` in the focus helper union (R14-anchor-ui) |
| `docs/help/COVERAGE.md` | **commit** | R14-anchor row now says Clip anchor switch shipped/tested; shots/tutorial still pending (matches R14-anchor-ui / 4101h1c) |
| `docs/help/music/images/note-repeat.png` | **restore** | Binary size-only rewrite (140115→146492); no reviewed harness task owns this change; stale harness regen |
| `src/renderer/src/store/musicEdits.ts` | **commit** (companion) | Exports `clipAnchorCommand`; required for MusicInspector import; same R14-anchor-ui leftover, omitted from Owns |
| `test/studioNav.test.ts` | **commit** (companion) | Adds `music.clipAnchor` to CLIP_EDITS list; same leftover, omitted from Owns |

Decision: Owns listed the 07:19 files but omitted the two companions already dirty from the same R14-anchor-ui session. Committing them with the UI files is the safest in-scope option (typecheck would fail without `clipAnchorCommand`).

## Tests (verbatim)
- `npm run typecheck`: clean (`tsc --noEmit` exit 0).
- Targeted: `node --import ./test/ts-hooks.mjs --test test/musicClipAnchor.test.ts test/studioNav.test.ts` → 16 pass / 0 fail.
- `npm run lint:boundaries`: exit 0; `UI layers: … ratchet ok.`
- Full `npm test` (once): `ℹ tests 5956` / `ℹ pass 5946` / `ℹ fail 0` / `ℹ skipped 10`.

## Commits
- (this commit) FIX-commit-or-restore-leftovers-0719: R14-anchor-ui Inspector Clip Anchor leftovers + COVERAGE; restore note-repeat.png (cursor)

## Follow-ups
None new. Harness shots/tutorial remain on existing `planning/queue/4101h1c-R14-anchor-ui-shots.md`.
