# UIREVIEW-MIX-v3-folders-groups

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 9 low)

Reviewed commits: 5772ad574 MIX-v3-folders-groups + dbb46a8e5 (typecheck fix); built by another session, I did not build it.
Boards read (Read image): planning/designs/concept/MixerV3.png, planning/designs/concept/MixerV3-live.png.
App shots: **none**. The harness is paused (planning/NO-APP-HARNESS) and the build report lists no shots. I judged from the code (src/renderer/src/components/music/mixerFolders.tsx, folderGroupsModel.ts, Mixer.tsx StripMeta l.446-466, strip row l.1291-1293, Add row l.1311-1335, Tools body l.1383-1390, mixer.css l.456-476), the builder's report and the boards. So the visual items below come from the code only. The look in all 7 themes and the layout at 1366x768 / live large-hit are **not checked visually**. Those shots are owed when the harness resumes.

## Difference table
| # | Element | Board | App (from code) | Difference | Severity |
| --- | --- | --- | --- | --- | --- |
| 1 | Folder strip header | "Drums" name, "FOLDER" label, lilac tint, no number | number + "F" type tag on meta row, name (selectable, keyboard role=button), "FOLDER · n tracks", tint = folder colour 14% over strip surface | Extra number/tag/count: more information, same layout | low |
| 2 | Collapse | not drawn | "▾ Collapse / ▸ Expand" shared Button under the label | Existing feature kept (never removed); on narrow strips the text button may crowd/wrap (no shot to confirm) | low |
| 3 | Combined folder meter | tall gradient bar filling the strip height | `LevelMeter` vertical, flex fills `--mx-fader-h`, 60% width (40% narrow), peak hold 1.5 s; value = loudest member peak from engine reports | Matches intent; honest (no audio path of its own, never a sum) | none |
| 4 | dB readout | "-6.0 dB" under M / S at the strip foot | peak-hold readout under the meter, **above** M / S | Order swapped; readout is a peak, not a folder volume (board value reads like a fader level) | low |
| 5 | Folder fader | none | none (folder volume owner 268 not built) | match | none |
| 6 | Folder M / S | M S, large in Live | M S shared Buttons, really mute/solo every member (engine `isAudibleInMix`); `.mx-strip` class so `mx-big` live sizes apply | match | none |
| 7 | Folder position | after its members (Kick, Snare, Hats, then Drums) | create inserts the folder **before** its first member (DAW folder-header convention, same as Arrange) | Placement only (Flexible tier) | low |
| 8 | Group badges | D / V / M letters top-right of strip head, next to pin | letters in the meta row after type tags, before pin; bus = solid border in bus colour, VCA = dashed; max 2 + "+N"; tooltip names them; HC theme forces text colour | Match. Two risks: meta row is `overflow: hidden`, so on narrow strips with icon + tag + Ø + T + 2 badges the badges can be cut; letter collisions (VCA "Drums" vs group "Drum bus" both "D") rely on border style only | low |
| 9 | Badges in docked mixer | (not on board) | `.mixer.docked .mx-meta { display: none }`, so badges are hidden when docked | Group membership not visible in the docked mixer (the Groups overview still lists it) | low |
| 10 | Group overview | notes: "group overview / Spill in inspector" | "Groups" panel in Tools dock after Routing: rows Group / VCA (nested indent) / Folder with member names, Select + Highlight (no Highlight for VCAs), InfoTip "?" | Placement Flexible (no inspector / dock tab row yet, same as Routing; MIX-v3-dock-ia not queued) | low |
| 11 | Spill from overview | Spill in inspector | Spill only on each VCA strip | MISSING (Spill is local Mixer state) | low |
| 12 | VCA row (Drums / Vocals / Music) | VCA cards at bottom | existing VCA strips, unchanged | not this task | none |

## UX checks
- Duplicate controls: none. "Folder from selected" (Add row) and Ctrl K run the same registry id `music.mixerFolderFromSelection`. Ungroup has 2 access points, the folder menu and `music.mixerUngroupFolder`. Both use one implementation (`ungroupFolderCommand`).
- Priority tier: folder strip M/S = Primary (on strip) ✓; Ungroup/Hide = Advanced (strip menu) ✓; Groups overview = Advanced (Tools dock) ✓; Folder from selected = Secondary (Add row) ✓.
- Labels: clear ("Folder from selected", "Ungroup folder", "FOLDER · 3 tracks"). Refusal reasons are specific, e.g. mixed parents, or a muted/soloed folder cannot be ungrouped. Explanations sit behind the InfoTip and tooltips, so the help-text rule is kept.
- Command registry: three held ids (Tools, no shortcut). That is correct for unreviewed commands. Exposing them is the manager's call after this review.
- Clutter: the folder strip is lighter than a track strip (no inserts/EQ/sends/fader). The overview is one compact list.
- 1366x768: the strip height is driven by `--mx-fader-h` like other strips. I could not see whether the Collapse button text fits on the narrow strip at 1366 (shot owed).
- Keyboard/focus: the folder name is role=button with Enter/Space, and every control is a shared `Button`/`DetailsMenu`. No raw `<button>`/`<input>` in the new code. The old pending-track placeholder (Mixer.tsx l.1298) still has a raw `<button>`, but that code predates this task and is now only reached by non-folder unknown types.
- Undo: create and ungroup are each one `batch` step (labels "Create folder" / "Ungroup folder").
- Clip-content rule: not affected (mixer only).
- Code note (not visual): `GroupsPanel` calls `readVcas(section)` on every render, so its `useMemo([section.tracks, vcas])` recomputes every time. This is harmless at mixer sizes.

## MISSING (with reason)
- Spill from the overview: Spill is Mixer-local state, so it is still reached from the VCA strip.
- Folder volume fader: folder volume (owner 268) is not built. The builder correctly left it undrawn.
- Phase-2 group controls (group insert bypass, sends, pan linking, nested-VCA editing): not built and correctly left undrawn.

## Outcome
PASS: no high or medium differences, so no fix task (review-loop cap untouched).
Suggested manager actions: (1) take harness shots when NO-APP-HARNESS is lifted (folder strip at 1366 narrow + Live large hits, badges on narrow strips, all themes); (2) consider showing group badges in the docked mixer, or a compact badge, since membership is invisible there; (3) MIX-v3-dock-ia is still unqueued (Routing + Groups panels as dock tabs), as already noted in UIREVIEW-MIX-v3-routing-dock.
Manager SIGNOFF pending.
