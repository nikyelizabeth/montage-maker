# UIREVIEW-DAW-E5a: review of the plugin editor UI (Editor button, Plugin editors list, native window placement)

Agent: claude-opus
Result: done
Verdict: **FAIL**. 0 high, 3 medium (M1 to M3), 6 low. One fix task queued: `planning/queue/3550a1a-FIX-DAW-E5a-review.md`, then the re-review `planning/queue/3550a1b-UIREVIEW-DAW-E5a-fix.md`.

I did not build this feature. I looked at every image named below myself and did not rely on the builder's report.

## Journey status
Music Studio, hosted plugins: insert a VST3 effect, open its editor window, dock it, show it again, close it. Everything works at 1366x768, 1440x900 and 1366x768 @150 % in all 7 themes. No crash, no data loss, no stage regressed. The findings are about usability (where the window opens, a button that looks like a toggle but is not one, and wasted space in Mix view), not about broken steps.

## How it was checked
- `npm run build`: ok (electron-vite, 445 ms / 19 ms / 806 ms).
- New review harness `planning/app/checks/uireview-daw-e5a.mjs` (review tooling only, same pattern as `uireview-daw-e4a.mjs`). It uses an isolated MM_DATA, a temp work folder and the test stub VST3. Run with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs`. Final line, verbatim: **`uireview-daw-e5a: 42/45 as expected`**. The 3 NOTE lines are `before play: Editor click gives a truthful note ""` at each size. The reopened song's slot was already `ready` (synced when the song opened), so the click opened the editor and there was nothing to refuse. This is not a defect. The refusal text was checked in code instead (L3). The `uireview-daw-e5a-refused-*` shots therefore show the dialog right after that first Editor click, with no refusal note. They are not evidence of a refusal.
- Key lines, verbatim:
  ```
  PASS 1366x768 native editor placed inside the work area {"bounds":{"x":80,"y":80,"width":640,"height":420},"screen":{"availLeft":0,"availTop":0,"availWidth":5120,"availHeight":1392,"width":5120,"height":1440,"dpr":1,"winX":3746,"winY":624,"outerW":1382,"outerH":776}}
  PASS 1366x768 Editor button shows the open state {"selected":"true","title":"Show the plugin editor window"}
  PASS 1366x768 slot menu has the editor entries ["Load plugin preset...","Show plugin editor","Dock plugin editor","Close plugin editor"]
  PASS 1366x768 dock list on screen {"list":{"top":617,"bottom":716,"left":946,"right":1366,"vw":1366,"vh":768},"tools":{"top":610,"bottom":627,"scrollerBottom":617,"clipped":true}}
  PASS 1366x768 Ctrl K lists Show / Dock / Close plugin editor ["COMMAND","Show plugin editorView","Dock plugin editorView","Close plugin editorView","Apply saved plugin settingsEdit","Relink plugin...Edit","Insert plugin...Edit"]
  PASS 1366x768 Dock parks (row Docked + Show) {"state":"parked","text":"MirageStubGain Audio 1 Docked Show Close", ...}
  PASS 1366x768 Mix view shows the Plugin editors list {"top":178,"bottom":716,"left":989,"right":1366,"vw":1366,"vh":768}
  PASS 1366x768 Ctrl K Show plugin editor after closing (focused slot from the dialog) {"option":{"disabled":"false",...},"editors":[{"key":"pluginEditor:t.trk-1:...","state":"detached","bounds":{"x":80,"y":80,"width":640,"height":420},"displayId":null}]}
  ```
  1440x900 and 1366x768@150 give the same results. The editor opens at x 80, y 80 at every size (1440: app window at screenX 3672).
- Code read to name causes (no changes): `src/main/pluginEditors.ts:139`, `src/renderer/src/components/music/PluginSlotsDialog.tsx:126-129,154`, `PluginEditorsList.tsx`, `MusicWorkspace.tsx:270-276`, `src/renderer/src/store/plugins.ts:346-405`, `src/shared/commands.ts:162-164`.
- Boards: there is no board for the editor button or the editors list (an extension of the slot dialog and the music dock). Compared against the existing slot row and dock patterns, ux-guidelines, and the standing owner rules.

### Images read (all in planning/app/shots/)
- Builder: `daw-e5a-slot-editor-open-1366x768.png`, `daw-e5a-dock-list-1366x768.png`, `daw-e5a-dock-list-parked-1366x768.png`, `daw-e5a-locked-1366x768.png`.
- Review, 1366x768: `uireview-daw-e5a-dialog-open-{light,hc,hardware}`, `-slot-menu-mirage`, `-dock-detached-{gray,studio}`, `-dock-parked-{light,hc,pink}`, `-mix-view-mirage`, `-ctrlk-mirage` (`-1366x768.png`).
- Review, 1440x900: `uireview-daw-e5a-dock-detached-mirage-1440x900.png`, `-mix-view-light-1440x900.png`.
- Review, 150 %: `uireview-daw-e5a-dialog-open-mirage-1366x768-150.png`, `-dock-parked-mirage-1366x768-150.png`, `-mix-view-hc-1366x768-150.png`.
- The full set (29 per size: dialog-open, dock-detached and dock-parked in 7 themes; slot-menu and mix-view in mirage/light/hc; ctrlk; after-ctrlk-show) was written by the run. I sampled every theme at least once. All rows came out the same in every theme (shared Button / Badge / Section / ListRow, tokens only).

## Table 1: differences (element | rule / expectation | app | difference | severity)
| # | Element | Rule / expectation | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Native editor window, first placement | Taskbar-safe UI. A new window opens where the user is working: on the app window's display, near the app. ux-guidelines: next step obvious. | A first-time editor opens at **the first display's work area + 80,80** (`pluginEditors.ts:139`, `areas[0]`). The harness had the app window at x≈3700 on a 5120-wide screen, and the editor opened at 80,80, about 3600 px away. On two monitors it opens on the first display even when the app is on the second. Every new editor opens at the same spot, exactly over the last one (no cascade). Saved places are restored correctly. | The window the user just asked for appears far from the app or on another monitor. Several editors hide each other. | **medium** |
| M2 | Slot row "Editor" button | ux-guidelines / owner philosophy: no look-alike controls with different behaviour. A pressed toggle releases on click. | While the editor is shown, the button is drawn **selected/pressed** (`aria-pressed=true`, harness `selected:"true"`). Its title stays "Show the plugin editor window" and a click only calls Show again. The user cannot close or dock the window from the button that looks like its on/off switch. | Looks like a toggle but does not toggle | **medium** |
| M3 | "Plugin editors" in **Mix view** (full-width mixer) | Owner philosophy: no clutter, no wasted space. The list is a small secondary panel. | `MusicWorkspace.tsx:276` renders `<Mixer/><PluginEditorsList/>` side by side in the row container, so the list becomes a **full-height right column** (1366: x 989-1366, y 178-716). That is about 28 % of the width for one 40 px row, with the rest empty (mix-view-mirage-1366, -light-1440, -hc-150). The mixer strips lose that width. The column has no separator from the mixer. | Wasted space, the mixer is squeezed | **medium** |
| L1 | Arrange dock at 1366x768 / 150 % | Stable layout | The list sits under the mixer's scroll area. The "▸ Tools: recorder, metronome, tuner" row is cut in half at the scroller edge (harness: tools top 610, bottom 627, scroller bottom 617; all 1366 and 150 % shots). It scrolls into view. At 1440 it fits. | Half-cut row | low |
| L2 | Dock / Show / Close buttons in the list | Clear labels and tooltips | "Dock" means *hide the window and keep it here*, not "attach into the app" as in most apps. The buttons have aria-labels but **no tooltip** (`title:""` in the harness). The help page explains it, the screen does not. The word comes from spec section 15. Keep it, but explain it on hover. | Unclear term, no tooltip | low |
| L3 | Refusal text `not-running` | Truthful, plain words | "The plugin is not running, so its editor cannot open. Play or sync the song first." "Sync" is internal jargon. The user can only play, or wait for the song to open. (Code only, see the NOTE lines above.) | Jargon | low |
| L4 | Ctrl K "Show plugin editor" with no slot used yet and nothing docked | Honest UI: a command never silently does nothing | `editorTarget('show', …)` returns null and the command does nothing, with no notice (`plugins.ts:402`). The option is not disabled in Ctrl K. Code only: the harness always had a focused slot. | Silent no-op | low |
| L5 | List row in Mix view | Spacing tokens | In the narrower Mix column, "MirageStubGain Audio 1" runs together with almost no gap (mix-view-*). In the dock, a wide gap separates the name from the track. | Inconsistent spacing | low |
| L6 | Slot ⋯ menu | Honest, relevant entries | "Show plugin editor" is offered even while the editor is already shown. It brings the window forward, which is harmless. | Minor redundancy | low (note) |

Not scored: "Active: click to bypass" covers the Dry/wet label while the bypass toggle has focus. This was already recorded as UIREVIEW-DAW-E4a-fix N4 (shared tooltip, in queue-hold). At @150 the reported editor width is 544 DIP against 640 at 100 %. The harness uses DPR emulation in the renderer only, so main's DIP mapping is not comparable here. This needs a real 150 % display (manual, noted for the fix).

## Table 2: UX check
| Topic | Finding |
|---|---|
| Duplicate controls | Fine. Editor button, slot ⋯ entries, list buttons and Ctrl K all reach the same three registry commands or store calls (one implementation). |
| Look-alike, different behaviour | M2 (pressed Editor button that does not release). |
| Priority tier | Primary: Editor button in the slot row (right place). Secondary: dock list (shown only while an editor exists, good). Rare: Ctrl K. In Mix view the list is given primary-sized space (M3). |
| Labels / tooltips | Aria-labels are good ("Dock MirageStubGain editor on Audio 1"). Tooltips are missing on the list buttons, and "Dock" is ambiguous (L2). |
| Registry / Ctrl K | Present: "Show / Dock / Close plugin editor" (View), searchable, no default keys (by design). The slot menu uses the registry. |
| Next step obvious | Opening is obvious. Finding the window is not when it opens far away (M1). |
| Clutter vs wasted space | Arrange dock: compact. Mix view: wasted (M3). |
| 1366x768 / 150 % | Everything is reachable. L1 half-cut row. |
| Keyboard / focus | Buttons are standard shared Buttons and reachable by Tab. The native window does not steal focus (SW_SHOWNA, builder's native test). |
| Themes | All 7 are readable. The Docked badge, buttons and selected Editor state are visible in Light, HC, Pink, Gray, Studio and Hardware. No raw colours (pluginEditors.css uses tokens only). |
| Standing rules | The menu row (File Edit View Media AI Tools Window Help) is on every shot. "Music Video" naming is correct. AI button and estimate chip are present. Lock: no plugin window is left (builder's check 28/28, locked shot reviewed). Help text stays out of the way (no hint paragraphs). |

## Remaining work
- `planning/queue/3550a1a-FIX-DAW-E5a-review.md` (Status: queued, Opus): M1-M3 plus the cheap lows L1-L5.
- `planning/queue/3550a1b-UIREVIEW-DAW-E5a-fix.md` (Status: queued): re-review. Review-loop cap: it may not queue another fix; leftovers go to queue-hold.

## Deviations
- Wrote a new review harness `planning/app/checks/uireview-daw-e5a.mjs`. This is outside the literal Owns line, but it is review tooling only, and the previous UIREVIEW (DAW-E4a) did the same. No product code, tests, baselines or native code changed.
- Dirty paths on entry (not mine, not committed): package.json, package-lock.json, planning/CODEX-TASK.md (promoted task), planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, 8 `planning/app/shots/daw-e3b-*` PNGs, deleted queue files (runner promotions), untracked Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.
- No tests run besides the build and the harness: the task is review-only and no code changed.

Manager: delete: none.
