# FIX-UX-player-real-page-review

Agent: claude-opus
Result: done
Board: planning/designs/concept/PlayerV3.png. Review fixed: planning/reports/UIREVIEW-UX-player-real-page.md (D1..D13).

## Journey status
Player journey (open Player page → pick from Library → play queue → queue action on Library floats → Home Player tab → close) passes end to end at 1366x768 and 1440x900 (harness: 28 PASS, 0 FAIL). No other journey touched.

## What changed and why
- **Player page layout (MediaPlayer `variant="page"`)**: no title row; the playlist panel runs the full height on the right; on top of it the position (2 / 3), `⋯ Actions` and `✕`; one-line playlist header `Playlist N items · total … Shuffle · Repeat · Clear` (text toggles, no checkbox icons, no underlined links); each row shows its length (mono, right), only the current row has the accent bar. One transport row: ⏮ ▶ ⏭ · TIMECODE/DURATION (HH:MM:SS:FF for video; click toggles frame number) · A–B loop · speed (1.0×) · Subtitles (when the video has tracks) · Frame step ‹ › · Volume · `⋯` (Stop, Mark In/Out, Clear marks, Loop this item, Normalize, Fit/Fill, Zoom, Fullscreen, Subtitle size, Open in its own window).
- **Floating player (`variant="float"`)**: 340 px wide, picture + one transport row (⏮ ▶ ⏭ ☰ time · mute · ⋯), queue folded until ☰, header title · n/N · Open Player · ✕; z-index 35 (under toasts at 40).
- **Detached window**: unchanged layout (no variant).
- **Studio bar on the Player page** (`HeaderPlayerStudioBar`): same bar empty and playing; no studio tabs, no project name, no undo; title centred ("Media Player" when empty); Compare A/B while playing; AI kept.
- **Status strip**: `Player · <item> · <n> in queue` / `Player · nothing playing` (`playerStatusLine`, shared/playerFloat.ts).
- **Pill dot**: `var(--accent)` on the Player page (`pillDotColour`).
- **Playlist lengths**: read from file metadata in the renderer through the same media:// URL the player plays (main's `player:probe` deliberately answers only for the detached window's queue, so no IPC was widened). Protected items and pictures show "–".
- Raw controls: new controls use the shared `Button`; shared selects/volume defined once for both layouts (MediaPlayer stays within its 38 raw-control allowance).
- commandOrganisation surfaces updated for the moved controls; fixture regenerated (`npm run ui:inventory`).
- Help: docs/help/video/jobs-and-player.md (playing page, ⋯ menu, float) + 3 refreshed images.

Touched modules: renderer components (MediaPlayer, PlayerDock, PlayerPage, Header, HeaderStudioBars, App status strip), shared (playerFloat, pageDestinations, commandOrganisation), styles.css, check script. No playback engine, IPC, media format or project change.

## Difference table (board vs app after the fix)
Side-by-sides: planning/reports/fidelity/player-page-fix-playing-1440x900.png, player-page-fix-playing-1366x768.png (Read next to the board).

| # | element | board | app now | status |
|---|---|---|---|---|
| D1 | Floating player at 1366 | small | 340x282, bottom right; toast "Added 1 item to the end of the queue." fully visible; no card covered; queue folded (no clipped rows) | fixed (harness: overlap=false) |
| D2 | Title row above viewer | none | none; viewer 2 px under the studio bar; 2/3, Actions, ✕ on top of the playlist; Detach in ⋯ | fixed |
| D3 | Studio bar on Player page | pill · title · Compare A/B | same bar empty and playing: pill · title · Compare A/B · AI; no tabs/project/undo | fixed |
| D4 | Status strip | item context | "Player · Untitled video · 3 in queue" | fixed |
| D5 | Duplicate controls | one each | Compare 1 (bar), Repeat 1 (playlist), no Queue button on page, Loop in ⋯ | fixed (harness counts) |
| D6 | Playlist header | one line, plain text | one line, text toggles, "· 0:09" total | fixed |
| D7 | Transport | one row | one row at 1366 and 1440; zoom/In/Out/Norm in ⋯ | fixed |
| D8 | Timecode | one HH:MM:SS:FF block | one TIMECODE/DURATION block, HH:MM:SS:FF | fixed |
| D9 | Playlist rows | current bar only, all lengths | current bar only; every row 0:03 | fixed |
| D10 | Themes | — | all states shot in Mirage, Light, HC at both sizes (18 shots), all Read | fixed |
| D11 | Pill dot | accent | accent | fixed |
| D12 | Empty-state tooltip in shot | — | focus moved off the pill; no tooltip | fixed |
| D13 | Empty playlist space at 1440 | comments + loudness panels | empty space under the rows (panels MISSING) | MISSING (no backing feature) |
| — | "Saved" next to title | shown | not shown: the Player saves nothing (project save state stays in the status strip) | builder decision, honest UI |
| — | Subtitles: English | always | shown only when the video has subtitle tracks; demo clips have none | supported, not in shot |
| — | Search, Share review link, section strip, comment card, loudness panel | shown | MISSING (no backing features; accepted in the review) | MISSING |
| — | Info overlay (codec line on picture), level meters | shown | not built (Info card in playlist instead) | low, follow review |

## Tests (real output)
- `npm run typecheck`: clean (`tsc --noEmit`, no errors).
- Touched tests: `node --import ./test/ts-hooks.mjs --test test/playerFloat.test.ts test/pageDestinations.test.ts test/player.test.ts test/uiReachability.test.ts test/headerLayout.test.ts test/navigationStore.test.ts test/accessibility.test.ts test/playerActions.test.ts test/playerKeys.test.ts` → `tests 82, pass 82, fail 0`; `test/ui/qaUi.test.ts …` → `tests 45, pass 45, fail 0`.
- Full suite (dot reporter, same args as `npm test`): 1 failure, pre-existing and queued as 3511b-FIX-studioNav-music-command-allowlist:
  `✖ video commands are hidden in Music Studio and offered in Video and Combined — AssertionError: no DAW command is registered before it works (test/studioNav.test.ts:125)`. First full run also showed `MediaPlayer.tsx: 54 raw controls, allowed 38`; fixed (shared Button/one definition per select), re-run passes.
- `npm run build`: ok. `npm run docs:map:check` was stale → `npm run docs:map` regenerated. `npm run lint:boundaries`: WARN only (pre-existing), ratchet ok.
- Harness: `planning/hw.ps1 check planning/app/checks/ux-player-real-page.mjs` → `ALL PASS` (28 checks incl. new D1–D9 assertions).

## Shots
planning/app/shots/player-page-{empty,playing,float-library}-{1366x768,1440x900}.png and -light-/-hc- variants (18).

## Deviations / notes
- planning/reports/UI-FEATURE-INVENTORY.md was regenerated by `npm run ui:inventory` but was already dirty on entry, so it is NOT committed (manager: commit or restore).
- Working tree was dirty on entry (many planning/ files, shots, queue deletions); none of those were committed.

## Follow-ups
- planning/queue/3511a2-UIREVIEW-FIX-UX-player-real-page-review.md (final review; loop cap).
