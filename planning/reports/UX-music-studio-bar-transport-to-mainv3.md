# UX-music-studio-bar-transport-to-mainv3
Agent: Claude
Result: partial (cp1-2 built; cp3 validation moved to queue/3495b-UX-music-studio-bar-qa-baselines.md)

## What
- Studio bar (Header.tsx musicBar): "Music studio ▾" pill (studio picker + Library), bordered Video|Music|Combined with filled dark chip + accent underline (CSS, shared by all studio bars), green "● Saved", Arrange|Mix|Edit, Search box with Ctrl K (runs `search.open`) replacing the ··· button (Library moved into the pill menu).
- Transport (music/TransportBar.tsx): five equal outlined square keys (start, stop, play pink / filled when playing, record red, loop pink when on) + the existing keyboard key; ONE dark LCD panel with BARS · BEATS, TIME, START/END/LENGTH as bar|beat|tick (— when no loop), tempo with "BPM · 4/4 · <key>" (key only if the project has one).
- Pure formatting moved to src/shared/music/transportFormat.ts (no timing logic touched).
- Strip: output meter now uses a teal→amber→purple gradient (existing --ok/--warn/--audio tokens) with the real dB readout.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/transportFormat.test.ts`: tests 4, pass 4, fail 0 (bar-43 fixture "043|3|346", length, caption with/without key).
- `npm run typecheck`: clean. `npm run build`: ok.
- Harness `ux-music-bar-shot.mjs`: 2/2 passed. Shot: planning/app/shots/ux-music-bar-music-1440x900.png; side-by-side planning/reports/fidelity/music-bar.png.
- NOT run: full `npm test`, `qa:ui` pr matrix, 1366x768/light/hc shots (follow-up 3495b).

## Board element → built / MISSING
| Element | Status |
|---|---|
| Studio pill, tabs, Saved dot, Arrange/Mix/Edit, Search | built |
| Five square transport keys, LCD panel, tempo + sig + key | built |
| Coloured output meter | built (bar-style closer to board in follow-up) |
| EDIT label + Grid / Slip / Shuffle / Smart tool | MISSING: no such edit modes exist for Music |
| SHORT / INTEGRATED LUFS, TP | MISSING: no loudness data in the Music engine; no fake numbers |
| Transport "More ▾" into studio picker | deviation: kept beside LCD (loop in/out, fold items) |
| Pill on Video bar | not added (Video uses the tab switch; styling shared) |
