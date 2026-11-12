# UIREVIEW-DAW-E5a-fix: re-review of the plugin editor UI fixes (FIX-DAW-E5a-review)

Agent: claude-opus
Result: done
Verdict: **PASS**. All three medium findings (M1-M3) are fixed. 0 high, 0 medium open. 6 low items remain (L1 remainder, L6 and 4 new lows N1-N4). Under the review-loop cap they all go to ONE polish file: `planning/queue-hold/3550a1c-POLISH-DAW-E5a-editor-ui.md`. No new fix task was queued.

I did not build this fix. I re-shot the evidence and read the images myself. I did not rely on the builder's report.

## Journey status
Music Studio, hosted plugins: insert a VST3 effect, open its editor, toggle it (dock / show) from the slot row, use the Plugin editors list in Arrange and in Mix, close it, and reopen it from Ctrl K. This works at 1366x768, 1440x900 and 1366x768 @150 % in all 7 themes. No crash and no stage regressed. The open items are layout polish and wording only.

## How it was checked
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs` (script unchanged). Final line, verbatim: **`uireview-daw-e5a: 63/66 as expected`**. The 3 NOTE lines are `before play: Editor click gives a truthful note ""` at each size. The slot was already `ready`, so there was nothing to refuse. This is the same as in both earlier runs and is not a defect.
- Key lines, verbatim (1366x768; 1440 and @150 match):
  ```
  PASS 1366x768 FIX M1 first editor opens near the app window (screenX/Y + 80) {"bounds":{"x":3834,"y":704,"width":640,"height":420},"winX":3746,"winY":624}
  PASS 1366x768 FIX M2 Editor click while shown docks it (button released, Show title) {"pressed":"false","title":"Show the plugin editor window","label":"Show MirageStubGain editor on Audio 1"}
  PASS 1366x768 FIX M2 second click shows it again at the same place (button pressed) {"onBtn":{"pressed":"true","title":"Dock the plugin editor window (the plugin keeps running)",...},"bounds":{"x":3834,"y":704,"width":640,"height":420}}
  PASS 1366x768 dock list on screen {"list":{"top":617,"bottom":716,...},"tools":{"top":610,"bottom":627,"scrollerBottom":617,"clipped":true}}
  PASS 1366x768 FIX M3 Mix view list is under the mixer, full width, compact {"listTop":617,"listH":98,"listW":1366,"mixerBottom":617,"mixerW":1366,"vh":768,"nameTrackGap":8,...}
  PASS 1366x768 FIX M1 next new editor cascades +32,+32 inside the work area {"first":{"x":3834,"y":704,...},"next":{"x":3866,"y":736,...}}
  PASS 1366x768@150 native editor placed inside the work area {"bounds":{"x":2125,"y":236,"width":545,"height":420},...}
  ```
- 1440x900: `tools ... "clipped":null` (the Tools row fits). Both 1366 sizes: `"clipped":true`.
- Code read (no changes): `src/renderer/src/store/plugins.ts:403-438` (`editorToggle`, `EDITOR_LIST_TIPS`, `EDITOR_NO_TARGET`, `runEditorCommand`), `PluginSlotsDialog.tsx:125-133`.
- Boards: there is no board for these elements. I compared them against the slot row and dock patterns, ux-guidelines, and the standing owner rules.

### Images read (planning/app/shots/, re-shot in this task)
- 1366x768: `uireview-daw-e5a-dialog-open-mirage`, `-fix-toggle-off-hc`, `-mix-view-mirage`, `-dock-parked-pink`, `-dock-detached-gray`.
- 1440x900: `uireview-daw-e5a-dialog-open-light`, `-dock-parked-hardware`, `-mix-view-light`, `-ctrlk-mirage`.
- 1366x768 @150: `uireview-daw-e5a-dialog-open-studio`, `-fix-toggle-off-light`, `-mix-view-hc`.
- That covers all 7 themes (mirage, light, hc, pink, gray, hardware, studio) and all three sizes.

## Table 1: first-review findings
| # | Finding (UIREVIEW-DAW-E5a) | App now | Status |
|---|---|---|---|
| M1 | First editor at display[0] +80,80, far from the app, no cascade | Opens at the app window +88,+80 (screen coords 3834,704 for a window at 3746,624; 1440: 3760,572; @150: 2125,236), on the app's display, inside the work area. The next new editor cascades +32,+32 (3866,736). After a dock / show it reopens at the same place. | **fixed** |
| M2 | Pressed Editor button does not toggle | Pressed while shown (pink fill, readable in light/hc/studio/mirage). Its title is "Dock the plugin editor window (the plugin keeps running)" and a click docks it. Once released (fix-toggle-off-hc / -light-150), a click shows it again at the same bounds. | **fixed** |
| M3 | Mix view list = full-height side column | One compact section (97-98 px) under full-width strips (mix-view-mirage-1366, -light-1440, -hc-150). The strips keep their full width. | **fixed** (new low N1, see below) |
| L1 | Arrange dock: "Tools: recorder, metronome, tuner" cut at the scroller edge at 1366 / 150 % | Still cut (harness `clipped:true`, tools 610-627 vs scroller 617; visible in dialog-open-mirage-1366, dock-parked-pink-1366, dock-detached-gray-1366). At 1440 it fits. | **not fixed** (builder declared it partial: shared mixer scroller in styles.css) → polish P1 |
| L2 | List buttons without tooltip; "Dock" unclear | Dock: "Hide the window and keep it in this list; the plugin keeps running". Show and Close are explained too. | **fixed** (wording differs from the toggle, N2) |
| L3 | "sync" jargon in not-running text | "...Play the song, then try again." (code / test; no refusal occurs in the harness) | **fixed** |
| L4 | Ctrl K editor commands silently do nothing with no target | `runEditorCommand` pushes `EDITOR_NO_TARGET[cmd]` as a toast (code / store test; not shown in a shot) | **fixed** |
| L5 | Name / track spacing inconsistent | 8 px gap token in both the dock and Mix (harness `nameTrackGap:8` at every size; visible in the shots) | **fixed** |
| L6 | Slot ⋯ menu offers "Show plugin editor" while already shown | Unchanged (harness slot menu lists Show / Dock / Close in every state). Harmless: it brings the window forward. | **not fixed** (was a note; not in the fix scope) → polish P5 |

## Table 2: new differences and UX check
| # / Topic | Finding | Severity |
|---|---|---|
| N1 Mix view bottom edge | With the list stacked under the mixer (M3), the mixer's own scroller ends mid-row. At 1366x768 and @150, the "Add group" / "Add return" buttons are cut in half at the list's top border (mix-view-mirage-1366: buttons at y≈609-617, list top 617; mix-view-hc-150 the same). They scroll into view. At 1440 they fit. Same root cause as L1 (shared mixer scroller in styles.css). | low |
| N2 Dock wording | The same action has two tooltips: "Dock the plugin editor window (the plugin keeps running)" on the toggle and "Hide the window and keep it in this list; the plugin keeps running" in the list. Use one explanation for both. | low |
| N3 Toggle accessibility | The Editor button sets `aria-pressed` AND flips its aria-label between "Show … editor" and "Dock … editor". A screen reader then says "Dock MirageStubGain editor on Audio 1, toggle button, pressed", which gives the state twice and in conflicting forms. WAI-ARIA practice: either a fixed label with aria-pressed, or an action label without aria-pressed. Matters for the queued screen-reader work (A11Y foundation). | low |
| N4 @150 editor width | At 1366x768 @150 the editor is 545 px wide in the reported bounds against 640 at 100 %. This was already noted in the first review. The harness emulates DPR in the renderer only, so it needs a real 150 % display to judge. Not scored. Carried over. | note |
| Duplicates | One implementation: the slot toggle, the slot ⋯ entries, the list buttons and Ctrl K all reach `showEditor` / `dockEditor` / `closeEditor` or the three registry commands. | ok |
| Look-alikes | M2 resolved: the pressed state now means "shown, click to dock". The list's Dock / Show / Close are plain buttons, and the Docked badge is a badge (not clickable). | ok |
| Tiers | Primary: the Editor toggle in the slot row. Secondary: the list, shown only while an editor exists, now compact in both layouts. Rare: Ctrl K. | ok |
| Labels / tooltips | Clear. N2 is a consistency nit. | ok / low |
| Ctrl K | Show / Dock / Close plugin editor (View) are listed (ctrlk-mirage-1440). With no target they give a notice (L4). | ok |
| 1366 usability | Everything is reachable. Two half-cut rows remain at the scroller edge (L1 Arrange, N1 Mix), both scrollable. | low |
| Keyboard / focus | Shared Buttons, reachable by Tab. Focus rings were unchanged from the first review. The native window still does not steal focus (builder's native test). | ok |
| Themes | All 7 are readable. The pressed Editor fill, the Docked badge outline, the list section border and the buttons are visible in light, hc, pink, gray, studio, hardware and mirage. No raw colours were added. | ok |
| Standing rules | The menu row File Edit View Media AI Tools Window Help is on every shot. "Music Video" naming is correct. The AI button and the estimate chip are present. No hint paragraphs. Windows are taskbar-safe: the editor is clamped into the workArea and the cascade wraps (builder's unit test + harness "inside the work area"). | ok |

Not scored (already in queue-hold as UIREVIEW-DAW-E4a-fix N4): the "Active: click to bypass" tooltip still covers the Dry/wet label while the bypass toggle has focus (every dialog-open shot).

## Remaining work
- `planning/queue-hold/3550a1c-POLISH-DAW-E5a-editor-ui.md` (Status: queued, Opus): P1 L1 remainder, P2 N1, P3 N2, P4 N3, P5 L6, P6 N4 (real 150 % check). Review-loop cap: no fix task was queued.
- The manager writes the SIGNOFF line.

## Deviations
- No tests besides the harness: this is a review only and no code changed.
- Dirty paths on entry (not mine, not committed): package.json, package-lock.json, planning/CODEX-TASK.md (promoted task), planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, 8 `planning/app/shots/daw-e3b-*` PNGs, deleted queue files (runner), untracked Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.
- Re-shooting overwrote the tracked `uireview-daw-e5a-*` shots from FIX-DAW-E5a-review with the same names. They are committed here as this review's evidence.

## Manager: delete
- `planning/app/shots/uireview-daw-e5a-failure-{1366x768,1440x900,1366x768-150}.png`: stale failure shots from the builder's first run (already listed in FIX-DAW-E5a-review). Not evidence.
