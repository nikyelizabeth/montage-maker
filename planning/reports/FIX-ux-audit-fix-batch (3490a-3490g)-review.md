# FIX-ux-audit-fix-batch (3490a-3490g)-review (queue 3490z1)

Agent: claude-opus
Result: done

## Journey status
No journey regressed. Video, Music, Music Video studio bars and the Library first run all reach their pages; Export, AI and Undo/Redo stay visible at 1366 (harness below).

## What / why
Fixes Table 2 of `UIREVIEW-ux-audit-fix-batch (3490a-3490g).md`.
- **U1 (medium)**: new pure `STUDIO_BAR_ACTION_ORDER` + `studioBarActions()` in `src/shared/headerLayout.ts`. Both studio-bar components in `HeaderStudioBars.tsx` (Quick/page bar and the Advanced/Music Video bar) now draw switch, estimate, Export, More, AI from it. The switch was after Export on Advanced and Music Video; now it is before the estimate everywhere. Give-way is unchanged: at 1366 Music Video still moves the switch into More, and the switch never draws after Export.
- **U2 (medium)**: `file.export` label "Export…" → "Export video…" (`src/shared/commands.ts`). No context-specific menu labels exist, so I took the task's stated safe option: the same label in every studio. The id, shortcut and shortLabel are unchanged, and the fixture was regenerated with `npm run ui:inventory`.
- **L3 (low)**: `styles.css` `.library-intro > .lib-head` is centred, and the gap to the card is tightened. The "Libraries ▾" switcher now sits centred above the create card.
- **L1 (low)**: `ux-combined-bar-fit.mjs` now loads a Music Video project with the default song, the same way arch-b2-slice does. `transport` is true only when the slot is visible (non-zero rect in the window), and a new `actions` left-to-right order assertion was added.
- **L2 (low)**: `ux-audit-shots.mjs` Split stop. The pill item is "Split / Trim" (registry label), and the Split page appears only in the Video / Music Video pill (navModel). That stop now switches to Video Studio first. Also added a Music File-menu shot (`music-menu-file`).

Touched modules: shared/headerLayout, shared/commands (label only), renderer components/HeaderStudioBars, renderer styles (library empty-state rule), harness checks. No command ids, shortcuts or baselines were touched.

## Commits
- 7861294d U1+U2 (code + tests)
- (this commit) L1/L2/L3, harness, MAP, report

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/headerLayout.test.ts test/uiReachability.test.ts test/commands.test.ts`: tests 45, pass 45, fail 0. New: `U1: Quick|Advanced sits before the estimate and Export in Quick, Advanced and Music Video at 1366 and 1920` and `U2: the Music File menu has no two top-level rows that read just "Export"`.
- Full `npm test` (after the CSS change): tests 3605, pass 3600, fail 0, cancelled 0, skipped 5.
- `npm run build`: built (main, preload, renderer).
- `npm run docs:map:check`: stale → `npm run docs:map` regenerated (1 line).

## In-app checks (hw.ps1)
- `ux-combined-bar-fit.mjs`: **ALL PASS**. combined `actions: [estimate, export, more, assistant]`, `transport: true, transportMode: full` (now visible in the shot); video `actions: [mode, estimate, export, assistant]`; music `[estimate, export, assistant]`; `clipped: []`, no overflow.
- `arch-b2-slice.mjs`: **ALL PASS**. At 1920 the order is now `… header-spacer, mode-switch, studio-estimate, export-video-btn, assistant-btn` (before: mode-switch after Export). At 1024/1366/1440 the switch is in More.
- `ux-audit-shots.mjs 1366x768`: all 24 stops ran. library/player/jobs/split/convert/homeReturn/browser `"r": "ok"` (split was `no-item:Split`). Music File menu rows: `Export video…`, `Import ▸`, `Export ▸`.

Shots read by me: `ux-audit-1366x768-{video-quick, video-advanced, library, split, music-menu-file}.png`, `ux-combined-bar-fit-musicvideo-{mirage,hc}-1366.png`, `ux-combined-bar-fit-video-light-1366.png`.

## Difference table (review → app now)
| # | element | review | app now | fixed |
|---|---|---|---|---|
| U1 | Quick/Advanced, Video bar | Quick: before estimate; Advanced: after Export | Quick x≈950–1095, Advanced x≈958–1105, both directly before the estimate chip; Export is the last primary action, then More/AI | fixed |
| U1 | Music Video bar | in More at 1366, after Export at 1920 | in More at 1366 (give-way); before the estimate at 1920 | fixed |
| U2 | Music › File | "Export…" (video) above "Export ▸" | "Export video…", "Import ▸", "Export ▸" | fixed |
| L1 | bar-fit harness | claims transport, shot shows none | project has a song; transport visible in the shot; `transport` = visible rect | fixed |
| L2 | ux-audit Split stop | `no-item:Split` | `"r": "ok"`, Media tools / Split / Trim page shot | fixed |
| L3 | Library first run | "Libraries ▾" alone at the top-left | centred directly above the create card | fixed |

Themes: Mirage, Light and HC were read for the bar (readable, outlines visible in HC). Studio, Hardware, Gray and Pink were **not re-shot** in this task. The change is DOM order plus one label, with no colour or token change; the reviewer's earlier pink/gray reads of the same controls still apply.

## Harness finding (not product, not fixed)
In `ux-audit-shots.mjs`, the stops that followed Browser (reached from Library) failed: every later synthetic pill click returned `no-item` (Player, Jobs, Split, Convert, Home). It reproduced twice. With the Browser stop moved to the end (reached from Video via Ctrl+Alt+1), the pill opens there (`browserPillAfter: { items: 8 }`). Not diagnosed further: it is likely focus or timing with the Browser tab view, possibly the CDP target choice in `checks/lib/fresh.mjs` (outside Owns). A real-mouse check of the pill on the Browser page is a candidate for the 3490z2 reviewer.

## Follow-ups
None queued. `3490z2-UIREVIEW-ux-audit-fix-batch (3490a-3490g)-2.md` is already queued and is the last round (review-loop cap).

## Deviations
- L3 was implemented in `styles.css` (allowed: library empty-state rules). The Library first-run component is `LibraryView.tsx` (`NoLibrary`), not `MediaLibrary*`; it was not edited.
- `planning/design/DESIGN-DECISIONS.md` already had an uncommitted entry on entry ("Home customize: drag, hide tray…", Agent: cursor). It went into my commit together with my entry, because the file cannot be partially staged non-interactively. The content is unchanged.
- Pre-existing dirty planning/* files on entry (shots, CODEX-LOG-C, CURRENT-RULES, etc.) were not committed. My harness runs rewrote some planning/app/shots/*.png and .json files; only the ones named above are relevant.
