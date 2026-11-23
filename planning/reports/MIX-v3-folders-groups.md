# MIX-v3-folders-groups — report

Agent: claude-opus
Result: done
Journey status: Music mix journey — no regression; folders become usable from the mixer (create, meter, mute/solo, collapse, ungroup), group membership visible on every strip.

## What and why
Mixer V3.2 Top-30 items 18 (mixer folders + folder meter; owner 266, 270) and 19 (group membership badges + overview; owner 297, 310). Boards MixerV3.png, MixerV3-live.png.

Touched modules (renderer Music mixer UI only; no engine, no project format change — folders and `parent` already exist in `shared/music/model.ts`):
- `src/renderer/src/components/music/folderGroupsModel.ts` (new, pure): `folderDescendants`, `folderMeterIds`, `combinedPeakDb`, `createFolderCommand`, `ungroupFolderCommand`, `groupBadges`, `groupOverview`.
- `src/renderer/src/components/music/mixerFolders.tsx` (new): `FolderStrip` + `FolderMeter`, `GroupBadges`, `GroupsPanel`, `useFolderCommands`.
- `src/renderer/src/components/music/Mixer.tsx`: folder tracks render `FolderStrip` (was a "saved track" placeholder); `StripMeta` takes the badges; Add row **Folder from selected**; Tools dock adds `GroupsPanel` after Routing.
- `src/renderer/src/components/music/mixer.css`: folder strip / meter, badges, overview (tokens only).
- `src/shared/commands.ts`: held `music.mixerFolderFromSelection`, `music.mixerUngroupFolder`, `music.mixerGroupOverview` (Tools, no shortcut, not in exposed-commands.json).
- Docs: `docs/help/music/mixer-views.md` (Mixer folders; Group badges and the Groups overview), `docs/help/music/basics.md` (Collapse wording), `docs/spec/2026-11-03-ui-command-map.md` row, offline help regenerated, `docs/MAP.md` regenerated.
- Tests/fixtures: `test/mixerV3FoldersGroups.test.tsx` (new), `test/studioNav.test.ts`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`.

Honest-UI choices (details in planning/design/DESIGN-DECISIONS.md):
- Folder meter = loudest member peak from the engine reports (no audio path of its own; never a sum). Board's "-6.0 dB" = peak hold readout, not a volume. No folder fader: folder volume (owner 268) is not built.
- Folder M/S are real: `isAudibleInMix` / `isMutedInMix` already apply folder mute/solo to members in `audioPlayback.ts` (test asserts it through the model).
- Create / ungroup = one `batch` command each (one undo step). Mixed-parent picks refused; ungroup refused while the folder is muted/soloed.
- Phase-2 group depth (group-level insert bypass, sends, pan linking, nested-VCA editing) is not drawn at all — nothing unfinished is clickable. Overview actions are view only (Select, Highlight).

## Checkpoints
1. Folders + folder meter — done. Undo: create and ungroup are single `batch` commands (test applies them through `applyMusicCommand`). Mixing shot: harness paused.
2. Group badges + overview — done; no Phase-2 controls (test asserts only Select / Highlight buttons, none for VCAs' Highlight). Shot: harness paused.
3. Shared components (`Button`, `DetailsMenu`, `LevelMeter`, `InfoTip`) and tokens only; commands registered, Ctrl K; UI gate tests pass.
4. This report; no new shots (harness paused, planning/NO-APP-HARNESS).

## Tests (real output)
- `npm run typecheck`: reported clean, but the runner autocheck (2026-11-23T09:17, planning/logs/autocheck-A-20261123-091658.log) found `test/mixerV3FoldersGroups.test.tsx(41,51): error TS2769` (`string | undefined` passed as the assert message). Fixed in a follow-up commit (message defaults to 'refused'); re-run: `tsc --noEmit` no output, mixerV3FoldersGroups tests 6, pass 6, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3FoldersGroups.test.tsx`: tests 6, pass 6, fail 0.
- Gate set `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` + mixerV3FoldersGroups / RoutingDock / Strip / Nav + studioNav: 131 tests, 0 failures (first run failed `studioNav` "no DAW command is registered before it works" and the shortcut snapshot until the three held ids were added to both lists).
- Full `npm test`: tests 7550, pass 7538, fail 0, cancelled 0.
- `npm run build`: ok. `npm run docs:map`: Generated docs/MAP.md (3251 inventoried files). `npm run ui:inventory`: no missing menu items or shortcuts.

## Fidelity vs boards (judged from code; harness paused)
| Element | Board | App | Status |
|---|---|---|---|
| Folder strip in the strip row | "Drums / FOLDER", lilac tint | Folder strip, name, "FOLDER · n tracks", tinted with the folder colour | fixed |
| Combined folder meter | tall gradient bar filling the strip | tall `LevelMeter` (flex fills fader height), peak hold | fixed |
| Folder dB under meter | -6.0 dB | peak hold readout in dB (not a volume) | deviation (honest: no folder volume) |
| Folder M / S | M S | M S (mute/solo every member) | fixed |
| Folder fader | none drawn | none | match |
| Collapse folder | not drawn | ▾ Collapse / ▸ Expand button (existing feature kept) | Flexible (feature kept, never removed) |
| Group badges on strip head | D / V / M letters | letters in meta row: bus (bus colour) + VCAs (dashed) | fixed |
| Group overview | "group overview / Spill in inspector" (notes) | Groups panel in Tools dock after Routing | Flexible (no inspector dock tab yet; same as Routing) |
| VCA row at bottom (Drums / Vocals / Music) | VCA cards | existing VCA strips (not this task) | unchanged |
| Spill from overview | Spill in inspector | Spill stays on each VCA strip; overview has Select | MISSING (Spill is local Mixer state; low) |

## Follow-ups / not done
- UIREVIEW: planning/queue/2160a11a-UIREVIEW-MIX-v3-folders-groups.md (already queued by the manager; not written by me).
- Folder volume (owner 268), nested folder drag, group-level insert/send/pan linking (301–303), group creation from selection with routing (296): Phase 2 — not built, nothing drawn.
- App shots for Mixing / Live boards when the harness resumes.

Commits: see git log (MIX-v3-folders-groups).
