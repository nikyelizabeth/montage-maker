# MIX-v3-snapshots — named mix snapshot pills (Save / Compare)

Agent: claude-opus
Result: done
Journey status: Music Mix journey unchanged and passing (no stage regressed); adds instant recall of named mixes from the Mix page header.

## What / why
Top-30 item 8 (MixerV3.png header "Verse A / Chorus B"). Named snapshots with Save / Recall / Compare / Update / Rename / Remove, saved in the project (sealed with it, encrypted when the project is protected) and one undo each, already existed (MX-8, `shared/music/mixerSnapshot.ts`, Snapshots ▾). The V3 slice adds:
- **Header pills** (`SnapshotPills` in `components/music/snapshotPanel.tsx`, model `components/music/mixSnapshotPills.ts`): the first 4 saved mixes as shared `Button`s beside Snapshots ▾; click = `recallSnapshotCommand` (one undo step); the pill of the mix that matches exactly is selected (`aria-pressed`); tooltip says how many settings recall would change; "+N" when more exist; disabled with a truthful title when the snapshots were written by another version. Main window Mix page only (not docked, not the pop-out).
- **Two held commands** (`src/shared/commands.ts`, category Tools → not exposed to automation, no shortcut): `music.mixSnapshotSave` (saves "Mix N"), `music.mixSnapshotNext` (recalls the next pill). Registered by `SnapshotPills` while shown.
- Help: `docs/help/music/mixer-snapshots.md` section "Saved mixes in the Mix page header". Command map row (`docs/spec/2026-11-03-ui-command-map.md`, required by test/commands.test.ts). Inventory + shortcut fixtures regenerated (only the 2 new rows). MAP regenerated.

Touched modules: renderer music mixer UI (Mixer.tsx, snapshotPanel.tsx, mixer.css, new mixSnapshotPills.ts), command registry (2 defs). No project format, engine, IPC, or security change.

## Tests (real output)
- `npm run typecheck`: ok (no errors).
- `test/mixerV3Snapshots.test.tsx`: 5/5 pass (model current/changes/overflow/next; JSON round trip keeps snapshots + pills; click Chorus B = one undo step, mix recalled, list unchanged, pill selected; no pills without saved mixes; held commands Tools/no shortcut/not exposed, Save adds "Mix 3", Next recalls Chorus B).
- Gate set `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` + mixerSnapshot, studioNav, mixerV3Snapshots, mixerV3MonitorBar: all pass (147, dot reporter, 0 failures) after updating studioNav's allowed-DAW list and the shortcut fixture.
- `test/commands.test.ts test/mixerV3Snapshots.test.tsx test/mixerV3Strip.test.tsx test/mixerV3Nav.test.tsx`: 49/49 pass.
- Full `npm test`: tests 7516, pass 7504, fail 0, cancelled 0.
- `npm run build`: ok. `npm run docs:map`: Generated docs/MAP.md (3235 inventoried files).

## In-app checks
Harness paused (planning/NO-APP-HARNESS). No app screenshots; judged from code and tests.

## Fidelity vs board (MixerV3.png; MixerV3-inspector.png unchanged by this slice)
| Element | Board | App | Status |
|---|---|---|---|
| Named snapshot pills | "Verse A" (selected, pink) + "Chorus B" in header | First 4 saved mixes as shared Buttons; matching one selected (shared selected state) | fixed |
| Pill position | Right side, before Inspector / More ▾ | Right after Snapshots ▾ in the existing header row | deviation (header has no right group yet; DESIGN-DECISIONS) |
| Snapshots Compare | Under More ▾ | Compare stays in Snapshots ▾ (diff table) | deviation (no More ▾ yet; no duplicate control) |
| Save | Not on board header | Snapshots ▾ + Ctrl K "Save mix snapshot" | kept |
| Status-strip "Verse A" | Footer shows current snapshot | Not built (shared status strip outside Owns); `data-current` carries it | MISSING-with-reason |
| Clip content (waveforms/thumbnails) | — | Untouched (mixer only) | n/a |

## Deviations
- Edited `docs/spec/2026-11-03-ui-command-map.md` (outside Owns) because test/commands.test.ts requires every command id there; one row only.
- `test/fixtures/*` and `planning/reports/UI-FEATURE-INVENTORY.md` regenerated (generated files; only the 2 new commands).

## Follow-ups
- UIREVIEW: planning/queue/2160a05a-UIREVIEW-MIX-v3-snapshots.md (already queued).
- Later header/workspace slice: right-aligned pill group + More ▾ (Compare / Width / Colour / Customize), status-strip snapshot name.

## Manager: delete
none
