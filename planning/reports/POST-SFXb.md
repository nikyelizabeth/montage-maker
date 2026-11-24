# POST-SFXb: SFX spotting UI and wiring
Agent: Claude
Result: done
Release: 1.8.9. Depends: POST-SFX (done).

## What
- **Library (cp1):** new Library op `setSfx` (`src/shared/library.ts`, beside `setSource`) records or clears `Asset.sfx` (licence lowercased, attribution/url cleaned and capped; empty licence clears; refused while the item's area is locked). The licence editor and the "Show: any / can be placed / missing or not allowed" filter (`LibraryQuery.sfx`) live in the spotting panel.
- **Project ops (cp2):** `arrangement.sfxLinks` (additive; migrate cleans it with `cleanSfxLinks`; feature flag `sfx-spotting` in `KNOWN_FEATURES`/`deriveRequires`). Ops `sfx.place` / `sfx.remove` in `src/shared/oplayer/defs.ts` (`sfxDefs`), one undo step each; `marker.remove` prunes the link in the same step. The op re-checks the licence gate and marker; the sealed-asset / locked-area refusal runs in `placeSfxFromLibrary` (renderer store) via `placeSfx` before the op, using the real Library facts.
- **Panel (cp3):** `SfxSpottingPanel.tsx`: marker list, local Library search, Place / Remove, licence editor, refusal reasons, empty states, (i) popover. Online search switch default OFF, shown only when a Library session exists (hidden when locked/decoy), and only gates a stub: no network call. Command `music.sfxSpotting` registered held (not in exposed-commands.json), behind Labs `labs.sfxSpotting`, Ctrl K only.
- **Credits (cp4):** `sfxCreditRows` / `withSfxCredits`; a new credits roll inserted from the generator presets starts with the project's de-duplicated attribution lines.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/sfxSpotting.test.ts` + `test/sfxSpottingOps.test.ts` + `test/markers.test.ts`: 21 tests, 21 pass (7 new: op place/remove + undo, refusals, marker delete prunes, sealed/locked refused, normalise drops bad links, Library `setSfx` + filter narrowing, CC BY reaches credits once).
- Required UI gate (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`): all pass after adding `music.sfxSpotting` to `test/fixtures/shortcut-snapshot.json`.
- Full suite (CSS changed), run in glob chunks with the dot reporter because the tool output truncates the combined run: a–c failed once (`architectureScaffolding`: panel called `window.api` directly; fixed by moving the call to `store/sfxSpotting.ts`), then `architectureScaffolding` re-run in the n–r chunk passes; d–m, n–r, s–z + `test/ui` all pass with no failures. a–c as a whole was not re-run after the fix (only that one test was). Also fixed: `commands.test` (command map doc), `studioNav.test` (allow-list), `uiReachability` (`npm run ui:inventory` regenerated the fixture).
- `npm run docs:map` regenerated MAP. `npm run build` not run (CSS-only styling plus new components; typecheck clean).

## Harness / UI check
Harness paused (planning/NO-APP-HARNESS); no app screenshots. Usability notes from code: shared Dialog/Button/Select/TextField/Switch/Popover; both lists are listboxes with Up/Down and `:focus-visible` ring; every control labelled; empty states for no markers, no results, no Library; 13px text and 28px rows use existing tokens (`--muted`, `--accent-soft`, `--border`) so all themes follow.

## Decisions / deviations
- Ops live in `oplayer/defs.ts` (the task's `src/shared/montage/ops` path does not exist; Overlap-ok).
- The Library SFX filter chip is in the spotting panel, not in `LibraryView.tsx` (large file, outside Owns); `LibraryQuery.sfx` is ready for it.
- Decoy detection uses `useLibraryUnavailable()` (the existing decoy signal); locked is the Library being unread.
- Panel is mounted in `MusicWorkspace` like ADR (studio:music+combined). Marker-driven placement does not yet render or mix the sound; it records the placement and credit.

## Follow-ups
- Mixing/rendering a placed sound (audio clip creation) and a LibraryView chip are separate tasks; no queue file written.
