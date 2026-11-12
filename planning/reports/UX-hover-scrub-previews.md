# UX-hover-scrub-previews
Agent: Claude
Result: partial (follow-up queue/3554ea-UX-hover-scrub-previews-b.md)

## What
Hover-scrub (SE-1) on media pool and Library video cards, plus an optional audio hover snippet.
- `src/shared/hoverScrub.ts` (pure): pointer x -> one of the 12 cached filmstrip frames, keyboard step, background position, `canScrub`, snippet window and `snippetAllowed`.
- `src/renderer/src/hover/scrubRuntime.ts`: strip picture per video through the existing `media:frameStrip` IPC (same disk-cached strip the timeline uses; protected items stay encrypted and are forgotten on lock) via the bounded thumb queue; snippet player (single `Audio`, setting + transport check).
- `Thumb.tsx`: video cards scrub on pointer move (frame overlay + thin position bar); with the ▶ button focused, ← / → step frames; audio cards with a duration get a snippet (rest 450 ms, or the card's own button, which works by keyboard).
- New setting `ui.hoverSnippet` (default off), Preferences row "Audio hover snippet". Scrub follows the existing Hover previews setting (off = only ▶). Help text added to the Library topic.
- Passed `duration` from MediaLibrary and LibraryView cards.

## Decisions
- Moving the pointer replaces rest-to-play (▶ still plays the muted preview). No decode happens during scrub; frames come from the cached strip.
- "Off while recording/playing": snippet is blocked while `audio:transportState.playing` (recording needs the transport running). No audio-service start is caused by this listener.

## Tests (real output)
- `npm run typecheck`: ok.
- `test/hoverScrub.test.ts` 5/5 pass; hoverPreview 5/5, help suite pass (16 tests, 0 fail in the combined run); settingsShapes/settingsSections/designTokens/designCheck 22/22 pass.
- Full `npm test` / `npm run build`: not run (task not complete; run at the last commit).

## Not done (-> 3554ea)
Home recent cards, template pickers, timeline clips, Storyboard/Convert `duration`, the in-app harness check and screenshots (no harness run this session), docs/help image.

## Deviations
None. Pre-existing dirty files in the tree (package-lock.json, planning shots, queue deletions, Testing/, vendor/) were not touched or committed.
