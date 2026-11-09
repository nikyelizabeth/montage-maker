# UIREVIEW-FIX-UX-one-page-selector-review — independent UI review

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 6 low). No fix task queued. The manager writes the SIGNOFF line.

The fix does what the previous review asked. On page bars (Library, Browser) no studio tab looks pressed, so the pill alone answers "where am I". Music Video Studio now shows Video | Music | Music Video with Music Video checked, using Video's width rules. The pill dot carries the studio colour. What remains is low-severity polish and the two manager items that were already open (M-1 and M-2).

## Journey status
Studio and page switching works from every bar (the builder's harness `ux-one-page-selector-shots.mjs` passed 124/124). I did not re-run it: the task allows a re-shoot only for a missing shot that is needed (see "Shots not present"). No journey regressed.

## Images read (checkpoint 1)
Boards: planning/designs/concept/MainV3.png, VideoEditorV3.png, BrowserV3.png.
App shots (planning/app/shots/), all 30 read:
- ops-video-mirage-1440x900, ops-video-mirage-1366x768, ops-video-light-1440x900, ops-video-light-1366x768
- ops-video-advanced-mirage-1440x900, ops-video-advanced-mirage-1366x768
- ops-library-mirage-1440x900, ops-library-mirage-1366x768, ops-library-light-1440x900, ops-library-light-1366x768
- ops-browser-mirage-1440x900, ops-browser-mirage-1366x768, ops-browser-light-1440x900, ops-browser-light-1366x768
- ops-music-mirage-1440x900, ops-music-mirage-1366x768, ops-music-light-1440x900, ops-music-light-1366x768
- ops-musicvideo-mirage-1440x900, ops-musicvideo-mirage-1366x768, ops-musicvideo-light-1440x900, ops-musicvideo-light-1366x768
- ops-musicvideo-advanced-mirage-1440x900, ops-musicvideo-advanced-mirage-1366x768, ops-musicvideo-advanced-light-1440x900, ops-musicvideo-advanced-light-1366x768
- ops-home-mirage-1440x900, ops-home-mirage-1366x768, ops-home-light-1440x900, ops-home-light-1366x768

Shots not present: ops-video-advanced-light-{1440x900,1366x768}. The check script does not produce them (the previous review had none either). They are not needed here: the fix does not change Video Advanced's tab state, and the light theme for D1, D2 and D4 is covered by the light shots for Library, Browser, Music Video and Music Video Advanced. I did not re-shoot.

Code read: `src/renderer/src/components/Header.tsx` 341–381 (`pagePillItems`, `studioTabs`), `src/shared/pageDestinations.ts` 38–58 (`studioTabStates`, `pillDotColour`).

Side-by-sides (`npm run fidelity:compose`):
- planning/reports/fidelity/uireview2-one-page-selector-musicvideo.png (MainV3 vs ops-musicvideo-advanced-mirage-1440x900)
- planning/reports/fidelity/uireview2-one-page-selector-browser.png (BrowserV3 vs ops-browser-mirage-1440x900)

## Board vs app (checkpoint 2)

| # | element | board | app | difference | severity |
|---|---|---|---|---|---|
| R1 (was D1) | Studio tabs on page bars | BrowserV3: pill "● Browser studio ▾" only | Library and Browser bars, both themes, both sizes: no tab is pressed (`aria-checked=false` for all three, Header.tsx:370 via `studioTabStates`). "Video" keeps the tab stop and a small dot. | Fixed. The pill and the tabs no longer disagree. | none |
| R2 (was D2) | Studio tabs in Music Video Studio | MainV3: three tabs, current one active | Advanced at 1440 and 1366, both themes: Video / Music / **Music Video**, with Music Video boxed. Quick at 1440: tabs shown. Quick at 1366: no tabs, the same rule as Video Quick. No clipped element in any bar (the AI button is visible in all four Advanced shots). | Fixed. | none |
| R3 (was D4) | Pill dot colour | VideoEditorV3 blue, MainV3 pink, BrowserV3 green | Video blue, Music pink, Music Video violet, Browser green, Library grey | Fixed, and it uses existing tokens only (`pillDotColour`). | none |
| L1 | Project-studio hint on page bars (mirage) | n/a | ops-library-mirage-*, ops-browser-mirage-*: "Video" is drawn in bright white beside two grey tabs, with a **pink** dot. | In mirage the hint is stronger than "subtle": bright text is close to an active look, even without the box. The dot is pink (`--accent-2`), which is Music's pill colour, shown beside "Video", whose studio colour is blue. The builder only recorded the light-theme case (lighter text). Suggest using the project studio's own colour for the dot (`pillDotColour(studio, null)`) and normal muted text weight. | low |
| L2 | Centre title in Music Video Advanced | MainV3: "Sunset Session · Saved" centred | ops-musicvideo-advanced-*-1440x900: "one-page-selector · Saved" sits right after the tabs (x≈466 of 1440) | The title is left of centre. The bar lays out the title in flow, and adding the tabs pushed it further left. Video Advanced shows the same at about x≈570. It is not caused by D2, but D2 makes it more visible. | low |
| L3 | Pill label on pages | BrowserV3 "Browser studio" | "Browser" | Manager decision (pages are not studios). Accepted. | low (accepted) |
| L4 | Browser breadcrumb "Home · Library · Player · Browser · Documents" | BrowserV3 shown | not shown | Omitted on purpose: it would be a second page selector (owner 2026-11-08 23:09). | low (accepted) |
| L5 | Tab label "Combined" | MainV3 / VideoEditorV3 | "Music Video" | Owner rename 2026-11-08 15:41. | none |

### Standing owner rules (checked)

| rule | seen | status |
|---|---|---|
| One page selector, on the left | One pill at the left on every studio and page bar (26 bar shots). No centred menu. Home keeps its own tab row. | OK |
| "Music Video" naming | Tabs, pill "Music Video studio", status "Music Video Studio · …", empty state | OK |
| AI button + estimate chip where Export exists | Video Quick/Advanced, Music Video Quick/Advanced: "Est. export: up to 3 s" chip + Export + AI | OK |
| AI in place of "···" | Video Advanced and Music Video Advanced still show "···" next to AI | pre-existing, M-2 (manager item) |
| Menu row File Edit View Media AI Tools Window Help | Library, Browser, Music, Home: OK. Video Studio adds Trim, Timeline, Clip, Playback. Music Video Studio adds Timeline, Clip. | pre-existing, M-1 (manager item). Not caused by this fix. Music Video now shows the same extras as Video. |
| Tokens only | Dot colours `--track-5`, `--mirage-pink`, `--mirage-violet`, `--muted`, `--ok`. Hint dot `--accent-2`. | OK |
| Honest UI | Tabs run `studio.<id>`. The tooltip says "(studio of the open project)". Nothing is faked. | OK |

## UX check (philosophy addendum)

| check | finding | severity |
|---|---|---|
| Duplicate controls | Pill + tabs: an accepted studio shortcut. They no longer disagree on pages. Music Video Advanced has an "Edit \| Export" mode switch **and** an "Export video" primary button (Video Advanced has only the switch). That is pre-existing and outside this change. | low (L6, manager) |
| Look-alike buttons, different behaviour | "Export" (mode tab) beside "Export video" (action) in Music Video Advanced. Same note as above. | low (L6) |
| Priority tier | Pill is Primary. Tabs are a Secondary shortcut, hidden at narrow Quick widths. Consistent across Video and Music Video now. | OK |
| Labels / tooltips | The project-studio tab tooltip adds "(studio of the open project)". aria-label "Page: Library" on page pills. Clear. | OK |
| Registry / Ctrl K | Tabs and pill items run `studio.*`, `file.home`, `workspace.*`, `player.open` (Header.tsx:342–344, 376). | OK |
| Next step obvious | On a page, the pill names the page and the tabs offer "go to a studio". Clear. | OK |
| Clutter vs space | Music Video Advanced at 1366 is full but nothing is clipped. Music Video Quick at 1366 drops the tabs, as decided. | OK |
| Small window 1366x768 | No clipped bar element in any 1366 shot | OK |
| Keyboard / focus | On page bars the roving tab stop sits on the project's studio, which is not checked. Left/Right runs `studio.<next>` and leaves the page, which is normal radiogroup behaviour (the arrow keys select). There is no in-place way to move focus between the tabs without switching, but that is the same in studios. | OK |

## Low items for the manager (no fix task: no high or medium)
- L1: In mirage the project-studio hint on page bars reads almost active (bright text) and uses a pink dot beside "Video". Suggest the studio's own colour token (`pillDotColour(studio, null)`) and muted text. This is small enough to include in the next Header task.
- L2: The centre title in Advanced bars sits left of centre. Consider a centred title slot when the next bar-layout task runs.
- L6: Music Video Advanced shows "Edit | Export" next to "Export video". Check whether that pairing is intended.
- M-1 (menu row extras in Video and Music Video) and M-2 ("···" beside AI) are unchanged and still open.

## Deviations
- No product code, test, script or baseline changed.
- I updated planning/CODEX-TASK.md (STATE/Status), CODEX-REPORT.md and CODEX-LOG.md as the finishing rules require.
