# UX-accessibility-errors-empty-states
Agent: Claude
Result: partial (follow-up: planning/queue/3435h2b-UX-accessibility-errors-empty-states-b.md)

## Done
- cp3: Preferences > Accessibility with Reduce motion, UI scale 80-200%, and (this session) a colour-blind-safe track palette (Okabe-Ito + white, `appearance.colorBlindTracks`, `trackPalette()` in `src/shared/musicUi.ts`, Mixer swatches use it). Commit bbaf752b.
- cp4: friendlyError + ErrorNotice (with one-click fix) used in JobsPanel, ConvertView, JobsCleanup, LibraryBackup, AudioDeviceSetup. Remaining raw: HomePage password/lock messages (intentional).
- cp5: Home Recent, Library, Jobs, Timeline use the shared EmptyState; no Templates list exists yet.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/track-palette-cb.test.ts test/appearance.test.ts`: the appearance tests pass; the palette test passes after replacing grey with white (grey vs reddish purple was 0.05 under deuteranopia).
- `npm run typecheck`: clean.
- Full `npm test` / build not run (left for the final commit of the follow-up).

## Not done (in follow-up)
cp1 keyboard-walk test, cp2 axe-core, harness screenshots (scale 80/150/200, empty states), help page.
