# UIREVIEW-MIX-v3-snapshots

Agent: claude-opus
Result: done
Verdict: **PASS**. No high or medium differences. Six low items below for the manager; none needs a FIX round, so no fix file was written.

Harness paused (planning/NO-APP-HARNESS): there are no app shots, and the builder's report (planning/reports/MIX-v3-snapshots.md) has none. I read both target boards as images (MixerV3.png, MixerV3-inspector.png) and judged the app from the code of commit 78e43ccb5:
- `src/renderer/src/components/music/snapshotPanel.tsx:135-186` (`quickSave`, `SnapshotPills`)
- `src/renderer/src/components/music/mixSnapshotPills.ts` (pure model: `snapshotPills`, `pillTitle`, `nextPillId`)
- `src/renderer/src/components/music/Mixer.tsx:1158-1160` (mount: after `SnapshotMenu`, `!docked && !isViewWindow()`)
- `src/renderer/src/components/music/mixer.css:68-70` (`.mx-snap-pills`, `.mx-snap-pill`)
- `src/shared/commands.ts:406-407` (`music.mixSnapshotSave`, `music.mixSnapshotNext`)
- `src/shared/music/mixerSnapshot.ts:169-178` (`saveSnapshotCommand`)
- `docs/help/music/mixer-snapshots.md` ("Saved mixes in the Mix page header")

I did not re-run tests. Test evidence quoted from the builder's report: typecheck ok, mixerV3Snapshots 5/5, gate set 147 pass, full `npm test` 7516 tests 0 fail, build ok.

## Difference table

| Element | Board | App (code) | Difference | Severity |
|---|---|---|---|---|
| Named mix pills | "Verse A" (selected, pink fill) + "Chorus B" (outlined) in the Mix sub-bar | First 4 saved mixes as shared `Button`s; matching mix uses `selected` (aria-pressed, shared selected style) | none in kind; pink fill comes from the shared selected token | — |
| Pill position | Right end of the sub-bar, just before Inspector / More ▾ | Directly after Snapshots ▾ (left/middle of the header row) | Placement only; the header has no right-aligned group yet. Recorded in DESIGN-DECISIONS (flexible tier per UX philosophy). | low |
| Recall behaviour | Click = recall | `recallSnapshotCommand` (same as Snapshots ▾ Recall), one undo step; click on the current pill is a no-op | none | — |
| Compare | Under More ▾ on board | Stays in Snapshots ▾ (diff table) | No More ▾ exists yet; no duplicate control created | low |
| Overflow | Board shows 2 mixes only | "+N" muted mark with title "More saved mixes are in Snapshots" | Not on board; sensible. The "+N" is a plain span (not focusable), so the title is mouse-only; the help page states it. | low |
| Status message | — | `role="status"` message (up to 6 s) rendered inside the pill group in the header row | A long refusal reason (e.g. not-writable text) sits in the header row at 1366x768 and can push the row; auto-clears after 6 s. Same pattern as SnapshotMenu. | low |
| Status strip "Verse A" | Footer "Mix view · V3.2 · 15 ch · Verse A" | Not built; `data-current` carries the name | MISSING-with-reason (shared status strip outside the parent's Owns) | low |
| Quick save naming | — | Ctrl K "Save mix snapshot" names it `Mix ${count+1}`; `saveSnapshotCommand` does not reject duplicate names | Save Mix 1, Mix 2, remove Mix 1, quick save → two pills both "Mix 2". Cosmetic, renamable in Snapshots ▾. | low |
| Command registry | — | Two held commands, category Tools, no shortcut, `project-writable` need, registered while the pills component is mounted (also when no pills exist yet) | none | — |
| Duplicate controls | — | Pills are a second access point to Recall (allowed: one command, several access points); Save/Compare/Update/Rename/Remove only in Snapshots ▾ | none | — |
| Priority tier | Primary (header) | Primary for recall; secondary actions in menu | none | — |
| Labels | "Verse A", "Chorus B" | User's own snapshot names, ellipsis at 14ch, full name in tooltip | none | — |
| Keyboard / focus | — | Shared Buttons, Tab order after Snapshots ▾, aria-pressed, group `aria-label="Saved mixes"`. Disabled (other-version) pills are not focusable, so their explanatory title is mouse-only; the Snapshots ▾ note covers it. | low (folded into the overflow/disabled note) | — |
| Docked / pop-out | — | Hidden when docked and in the view window | consistent with board (main Mix page) | — |
| MixerV3-inspector.png | Same pills with Inspector selected | Slice doesn't touch the inspector; pills same as MixerV3 | none | — |
| Clip content rule | — | Mixer only; no clip rendering touched | n/a | — |

## Low items for the manager (no FIX round)
1. Move the pills to a right-aligned group before Inspector / More ▾ in the later header/workspace slice.
2. Compare under More ▾ once More ▾ exists (keep one control).
3. Status-strip snapshot name ("Verse A") from `data-current` when the shared status strip is in scope.
4. Quick save: pick the first free "Mix N" name instead of count+1.
5. Pill message: consider showing refusals as a toast instead of inline in the header row at 1366x768.
6. "+N" and disabled pills: make the explanation keyboard-reachable (e.g. focusable +N that opens Snapshots ▾).

## Fix file
None (no high/medium).

## Manager: delete
none
