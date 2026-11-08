## STATE (updated 2026-11-08 by Claude)
Last commit: this commit, 1.6.9 UX: Music studio bar + transport LCD + meter strip to MainV3
Done: cp1 studio bar, cp2 transport + strip (LUFS and Grid/Slip/Shuffle MISSING, not in app)
Next action: queue/3495b-UX-music-studio-bar-qa-baselines.md (1366/light/hc shots, qa:ui baselines, full npm test)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-music-studio-bar-transport-to-mainv3
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: src/renderer Music studio bar, transport row and the strip under it, their CSS block, tests, planning/reports, planning/reports/fidelity
Must-not-touch: native/ audio code, transport timing logic (only presentation), project format, the File/Edit menu row (it stays â€” owner rule)

# Goal
Owner 2026-11-08 14:39 PT: "the music studio bar looks different â€” play/pause buttons, that whole bar and the small one under it". Manager compared planning/reports/fidelity/music-view-arrange.png (1.6.8) with planning/designs/concept/MainV3.png (top 200 px). Make all three rows match MainV3 (keep the File/Edit menu row above them).

## 1. Studio bar (row under the menu)
- Left: logo, then a "Music studio â–¾" pill (studio picker, same as Combined's), then a bordered segmented control Video | Music | Combined where the active tab is a filled dark chip with an accent underline â€” NOT the current pink-filled pill.
- Centre: project name in bold + green dot "â— Saved" (green text), not grey "Saved".
- Right: Arrange | Mix | Edit segmented control (same style as the studio tabs), then a Search box with "Ctrl K" hint (opens the existing command search) instead of the "Â·Â·Â·" button (move the Â·Â·Â· items into the studio picker menu or keep Â·Â·Â· after Search only if items cannot move).

## 2. Transport row
- Five equal square outlined buttons: |â—€ (to start), â–  stop, â–¶ play (accent outline + accent icon, filled when playing), â— record (red icon), loop (accent when on). Replace the big round pink play button and the dim record dot.
- ONE dark rounded LCD panel holding: BARS Â· BEATS large pink mono "043 | 3 | 346", divider, TIME lilac mono, divider, START / END / LENGTH three rows of real values (bar|beat|tick; show "â€”" only when no range), divider, tempo "120.00" large pink + "BPM Â· 4/4 Â· <key>" small (key only if the project has one). Replace the separate small boxes and the far-right START/END dashes.
- Right: "EDIT" label + Grid / Slip / Shuffle segmented buttons + "Smart tool" button IF those edit modes exist in the app (Grep); if not, leave them out and list MISSING. Move "More â–¾" into the studio picker / Â·Â·Â· menu.

## 3. Strip under the transport
- Replace the small "OUT âˆ’âˆž dB" chip with the MainV3 strip: left a compact colourful level/spectrum meter (bars coloured tealâ†’amberâ†’purple) fed by the existing output meter data; right "SHORT â€¦ INTEGRATED â€¦ LUFS  TP â€¦" readouts ONLY if loudness values exist in the app (Grep for LUFS / loudness meter). If no loudness data exists, show the coloured output meter only and list LUFS as MISSING. Never show fake numbers.

Tokens only (design-check), no raw hex. Reading rule: Grep plus offset/limit; never Read styles.css or TimelineView.tsx whole. The same studio bar component is shared with Video/Combined â€” check them too and keep them consistent (VideoEditorV3 / CombinedV5 use the same bar).

## Checkpoints
1. Studio bar (1) + tests; shots of Music, Video, Combined bars.
2. Transport (2) + strip (3) + tests (transport button states, LCD values from a fixture at bar 43).
3. Shots mirage/light/hc 1440x900 + 1366x768; `npm run fidelity:compose -- planning/designs/concept/MainV3.png <shot> planning/reports/fidelity/music-bar.png`; `git add -f`. `npm run qa:ui -- --matrix=pr --only=1366x768@100` and `--only=1920x1080@150` (refresh only music/video/combined rows changed by this restyle with stated cause, then `node planning/app/restore-baselines.mjs`), `npm test`, `npm run build`. Report planning/reports/UX-music-studio-bar-transport-to-mainv3.md with a table: board element â†’ built / MISSING (reason).
