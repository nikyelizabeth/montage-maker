# FIX-UX-clip-alternates-badge-review
Agent: claude-opus
Result: done

Journey status: Video editing journey unchanged (no stage regressed); clip alternates now visible in Advanced filmstrip rows.

## What / why
Fixes the UIREVIEW-UX-clip-alternates-b findings.
- cp1 (high) — `drawTimelineRowAltBadges` (TimelineView.tsx) runs after `drawTimelineRowClipBars` and `drawTimelineRowThumbs`, so thumbnails no longer paint over the signal. The count is now a separate `n▤` chip at the clip's left with its own backing (clip kind colour + readable-ink outline). It does not depend on the title label. The label moves right to leave room for the chip and no longer carries `[n▤]`.
- cp2 (medium) — stacked edges are 3 px, full alpha, with a 1 px contrast outline (the opposite of `readableInk`), placed 7 px and 12 px in from the clip end (`ALT_EDGE_RESERVE` 16 px kept clear), so the selected clip's trim grip no longer hides them. Edges draw at any row height >= 8 px; the chip needs >= 14 px.
- cp3 (medium) — `cycleSelectedMusicAlternate(dir)` in store/clipEdits.ts: one undoable `store.edit('Cycle music alternate')` on the selected music piece. Registered as `timeline.musicAltNext` / `timeline.musicAltPrev` (Command Search "Next/Previous music alternate", workspace montage, no own keys). Alt+] / Alt+[ (`timeline.altNext/altPrev`) route to the music piece when no clip is selected, the same rule S/split uses.
  - Codex decision: I used ids `timeline.musicAlt*` rather than `music.alt*`. The `music.` prefix is reserved for working Music Studio DAW commands (studioNav.test.ts), and music pieces with alternates live on the Video timeline's music row. There is no Music Studio surface for music alternates yet.
  - Bug found and fixed (outside Owns, recorded as a deviation): `syncMusic` (src/shared/montage/audio.ts) did not count a piece's stacked alternate tracks as used. After a cycle, the take that moved into the stack was re-added as a new music piece. Fixed by counting `alts[].sourceId` as used. The new test covers it (1 piece after the cycle).
- cp4 — review `planning/queue/3554ec1b-UIREVIEW-UX-clip-alternates-badge-fix.md` was already queued by the review task; no change needed.

Touched modules: renderer timeline (TimelineView.tsx), renderer store (clipEdits.ts), shared commands registry, shared montage/audio (syncMusic), help page, command-map spec, test fixtures (shortcut snapshot, ui-feature-inventory).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/clipAlternates.test.ts`: tests 7, pass 7, fail 0 (new: "timeline.musicAltNext cycles the selected piece as one undo step, without re-adding the stacked take").
- commands/uiReachability/shortcutSnapshot/clipAlternates/mix: tests 47, pass 47, fail 0. This was after `npm run ui:inventory`, the snapshot entries and the command-map doc entry.
- Full suite (dot reporter, same args as `npm test`): exit 0, no failures. The first full run failed `studioNav.test.ts` "no DAW command is registered before it works" because of the `music.alt*` ids; that led to the rename above.
- `npm run typecheck`: ok. `npm run build`: ok (after the rename).

## In-app check
`powershell -File planning/hw.ps1 check planning/app/checks/ux-clip-alternates-badge.mjs` on the new build: 10/10 PASS (`{"pass":true,"n":10,"failed":0}`). Alt+] while playing: h1m0 -> h1m1, transport still playing. The check gained an unselected-clip pass in mirage, light and hc, a row-size S shot, and a re-select before Alt+].
Shots (planning/app/shots/): ux-clip-alternates-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (selected), ux-clip-alternates-unselected-{mirage,light,hc}-1366x768.png, ux-clip-alternates-rows-s-1366x768.png, ux-clip-alternates-after-altnext-1366x768.png.
I read the mirage, hc (selected), light (unselected) and rows-s shots. The `3▤` chip is visible over the filmstrip at the clip's left in all of them. The outlined stacked edges show at the clip's right end, separate from the trim grip.

## Not done / limits
- The rows-s shot does not show short rows: the "S" button in the timeline toolbar did not change the row height, so the rows look the same as L. The edge-only path for 8-14 px rows is in code but has no app evidence. The re-review should check it at the default Quick row size.
- docs/MAP.md: `npm run docs:map:check` reported stale before commit. Regenerating changes only the inventory hash, and I added no files (the dirty untracked files on entry are inventoried). I left it uncommitted; I could not restore it (git checkout/restore refused).
- No Music Studio / Music Video arrangement UI for music alternates (none exists to wire into); the command works from the Video timeline music row and Ctrl K.
- Dirty files on entry (not mine, not committed): package-lock.json, planning/CURRENT-RULES.md, planning/design/UX-ORGANISATION-MAP.md, planning/roadmap/RELEASE-MAP.md, daw-e3b shots, deleted planning/queue files, Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.

## Deviations
- src/shared/montage/audio.ts (`syncMusic`), docs/spec/2026-11-03-ui-command-map.md, test/fixtures/shortcut-snapshot.json, test/fixtures/ui-feature-inventory.json are outside Owns. They were required by the bug fix and by the registry tests for the new commands.

## Follow-ups
- planning/queue/3554ec1b-UIREVIEW-UX-clip-alternates-badge-fix.md (already queued).
