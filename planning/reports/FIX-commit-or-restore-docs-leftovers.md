# FIX-commit-or-restore-docs-leftovers

Agent: cursor  
Result: done  
Release: 1.6.15

## What / why
Lane-b ff-only merges failed because develop had uncommitted edits in three docs files. Diffed each; all three belong to the already-committed R14-anchor-ui feature (`music.clipAnchor` in `src/shared/commands.ts`, App focus binding, MusicInspector Anchor control). Committed all three; restored none.

## Per-file decision
| File | Decision | Reason |
|---|---|---|
| `docs/automation/exposed-commands.json` | **commit** | Adds reviewed id `music.clipAnchor` already in the registry |
| `docs/help/music-video/anchors.md` | **commit** | Documents the shipped Anchor switch UI (replaces “not available yet”) |
| `docs/spec/2026-11-03-ui-command-map.md` | **commit** | Lists `music.clipAnchor` / Clip anchor… with the other clip focus commands |

## Added automation id (security review)
- **`music.clipAnchor`** — already committed; run path only calls `focusClipField('insp-clip-anchor')` (local Inspector navigation). Needs: `unlocked`, `studio:music+combined`. No secrets, network, export, or destructive action. Safe to expose.

## Commits
- (this commit) docs: commit R14-anchor-ui leftovers (clipAnchor allow-list, help, command map) so lane-b merges are not blocked (cursor)

## Tests (verbatim)
- `npm run typecheck` — clean (exit 0)
- `npm run docs:map:check` — `docs/MAP.md is current.`
- `npm run lint:boundaries` — exit 0; `UI layers: … ratchet ok.` (pre-existing WARNs unchanged)
- `node --import ./test/ts-hooks.mjs --test test/commands.test.ts test/automation.test.ts` — `ℹ tests 53` / `pass 53` / `fail 0`
- `npm test` (once, before last commit) — `ℹ tests 5950` / `pass 5940` / `fail 0` / `skipped 10`

## Clean for Owns docs
After commit, `git status --short` for the three docs files is empty.

## Follow-ups
None.
