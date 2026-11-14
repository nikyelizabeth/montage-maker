# 1.8.4 Linked variations + project branching: overview (PLAN-1.8.4, Agent: Claude)

Proposed build tasks for the manager to place (planning/replan/proposed-tasks rule, owner SPEED direction). Prefix range 4962-4989 (4990 is PLAN-3d-compositing, untouched); gates 4993 REVIEW, 4995 QA, 4996 prep, 4997 R-release (in `gates/`). If split: second part uses 4997za.. with gates 4997zw..4997zz (see report).

## Scope
- PF2-7 Linked content variations: one master production + derived variations (YouTube 16:9, TikTok/Reels 9:16 highlights, lyric video, 1:1 teaser, clean version) sharing sources and selected edits; master changes propagate, intentional overrides preserved (inheritance flags + conflict view); variation-specific export presets; design hooks for language versions (1.8.11 PF2-4) and short-form tools (1.8.13).
- Owner 2026-11-11 19:24 PROJECT BRANCHING: git-like branches (alt mix/arrangement/instrument choice) without duplicating media, switch + A/B compare, history, merge selected changes (per track/clip/mix setting) with conflict view, all encrypted inside the project format, with undo. Design task first (senior-engineer review of merge model), then build tasks + UIREVIEW.

## Audit (read-only, 2026-11-13)
| Existing | Where | Use |
|---|---|---|
| Project snapshots (save/hourly/before-operation/manual/before-restore, sealed) | `src/main/storage.ts` snapshotProject/createManualSnapshot/restoreProjectSnapshot/snapshotDirFor; `src/shared/snapshotTypes.ts` | Branch storage and history build on this; never a second snapshot store |
| Rolling backups + restore copy | `storage.ts` rollingBackupProject/restoreRollingBackupCopy; `src/shared/backupPolicy.ts` | Safety net before merge/promote |
| Undo/history, per-studio | `src/shared/history.ts` (HistoryStudio video/music/combined) | Variation/branch operations are undoable steps |
| Project model (clips, tracks) | `src/shared/montage/model.ts`, `src/shared/project.ts`, `projectKind.ts` | Overlay model extends with optional fields only; unknown-field preservation |
| Export presets/goals/formats | `src/shared/exportFormats.ts`, `exportGoals.ts`, `src/main/estimate.ts`, `ExportNormal.tsx`/`ExportSetup.tsx` | Per-variation preset = reference to these, no second preset system |
| Commands, menus, inventory | `src/shared/commands.ts`, `menuModel.ts`, `npm run ui:inventory` | All new actions registered once |
| Ops audit/approval | `src/main/opsAudit.ts`, `opsApproval.ts` | Propagation/merge audit trail |
| Not present | grep of src/ for variation/derived project/branch merge/smart reframe/short-form tools | Greenfield: variation model, branch store, merge, conflict view. Smart reframe and short-form tools (1.8.13) do not exist yet: variations ship manual/centre-crop reframe with an interface for them |

## Journey stage
J1 stage 7 (vertical promo variants) becomes possible; tutorial required (HD-2).

## Decisions made (manager decisions for the task files)
1. A variation is a derived *overlay* on the master project (per-item inherit/override flags), stored inside the same encrypted project file as optional additive fields (no new store, no production migration; PQ-2 versioning + unknown-field preservation apply). Sources are shared by reference; originals never modified.
2. Branches reuse the sealed snapshot mechanism (content-addressed per-item deltas where cheap, else whole-project snapshots that share media by reference); media never duplicated.
3. Variations and branches are different axes: a branch is a point-in-time alternative of the whole project; a variation is a permanent derived deliverable. A variation of a branch is allowed only after the design task says so.
4. Merge is per item (track / clip / mix setting) three-way (base = branch point). No automatic overwrite of overrides; conflicts shown in one shared conflict view used by both features.
5. Smart reframe / short-form tools / language versions: interfaces only (reframe provider, text/audio swap slots); no stub shipped as a feature.
6. Patent: none known for overlay/branch/merge (generic version control); Patent: none known, check planning/legal/PATENT-CHECKLIST.md at activation anyway.

## Binding block (every task in this release; do not shorten when activating)
Read docs/MAP.md and each touched module README/contract first; name touched modules + acceptance. Reuse command registry, operation log/undo, snapshots, jobs, export presets, shared UX components/tokens (docs/spec/ux-guidelines.md); never build a second implementation. Protected projects: variations, branches, overlays, conflict data, thumbnails, previews, temp and derived outputs stay encrypted per profile; no plaintext disk, no shared cache, no cross-profile dedup or equality oracle; hidden/decoy isolation, lock cancellation (lock mid-merge leaves the project unchanged), redacted diagnostics. Inputs untrusted: bound sizes/depth/counts. Originals preserved; no purchases/accounts/software installs; no unsupported legal/security claims; consent/licence checks for any media a variation exports. PQ-2 versioning, unknown-field preservation, atomic backup/verify/refuse stay authoritative; backup before any merge or promote. No new engine/process/security policy or production migration without a recorded gate approval (G-DATA/G-MIGRATE for existing-data conversion; additive optional fields need none). Video-only projects never start the audio service; RT audio never waits on IPC/disk/locks. Preview and export agree for every variation (same resolver). Windows/macOS/Linux compile/test or truthful platform gaps. Visible changes ship docs/help page + COVERAGE entry + real harness screenshots in desktop test-window mode (all themes for UI tasks); Quick/Standard/Pro never hide data. Checks: typecheck + only touched tests while working; full npm test/build once before the last commit of the task if CSS/tokens changed or it is the final task. Never quarantine security/encryption/integrity/recovery/parity tests. Regenerate/check docs MAP after source/contract changes. Comments follow the 2026-11-13 comment rules.
Commit rule: after the relevant tests pass commit on develop as "1.8.4 Variations: <Id> ... (Claude)" (use the agent name; put [major] only on the final commit of a user-visible major feature); update STATE before every commit and before stopping, HANDOFF/CHECKLIST at stage steps. Runner alone publishes/pushes/tags; stable checkout/data untouchable (never `..\montage-maker`, never dist:stable).
