# UIREVIEW-DAW-E4a-fix: re-review of the plugin slot settings UI fix round

Agent: claude-opus
Result: done
Verdict: **PASS**. All three medium findings (M1–M3) and lows L1–L5 from the first review are fixed. 0 high, 0 medium. Four new low differences are left. Under the review-loop cap they go to `planning/queue-hold/3540a1c-POLISH-DAW-E4a-slot-ui.md` and not to a new fix task.

I did not build this fix. I looked at every image listed below myself and did not rely on the builder's before/after table.

## Journey status
Music Studio, hosted plugins: a song whose plugins are missing, from another version, have unreadable settings, or have a damaged slot entry opens and plays. Every state shows its notice and next action inside its own slot at 1366x768. A missing or unreadable plugin now shows in the mixer strip without opening the dialog. No journey stage regressed.

## How it was checked
- `npm run build`: ok (electron-vite, built in 442 ms / 20 ms / 839 ms).
- Re-shot the current build with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs` (isolated MM_DATA, temp work folder, five-state chain). I did not change the script. Final line, verbatim: **`uireview-daw-e4a: 40/40 as expected`** (0 NOTE). Key lines, verbatim:
  ```
  PASS 1366x768 mixer chip shows the missing plugin [{"t":"MirageStubGain","cls":"mx-chip differs","st":"version-differs","title":"MirageStubGain: saved settings from another version, not applied"},{"t":"Studio Plate Reverb","cls":"mx-chip off problem","st":"missing","title":"Missing plugin: Studio Plate Reverb. Audio passes through."},{"t":"+3","cls":"mx-chip problem","st":null,"title":"3 more inserts, 1 could not be read, 1 not running"}]
  PASS 1366x768 relink panel in the missing slot's row, on screen, focused {"inRow":"uir-missing","top":463,"bottom":589,"vh":768,"visible":true,"focusIn":true,"focus":"plugin-panel-cancel","title":"Relink Studio Plate Reverb"}
  PASS 1366x768 Cancel returns focus to the slot menu ""
  PASS 1366x768 save preset panel in the first slot's row, on screen, focused {"inRow":"uir-other","top":268,"bottom":411,"vh":768,"visible":true,"focusIn":true,"focus":"plugin-preset-name","title":"Save preset of MirageStubGain (slot 1)"}
  PASS 1366x768 load preset panel in the first slot's row, on screen, list focused {"inRow":"uir-other","top":268,"bottom":411,"vh":768,"visible":true,"focusIn":true,"focus":"plugin-preset-pick","title":"Load preset into MirageStubGain (slot 1)"}
  PASS 1366x768 Ctrl K lists plugin slot commands [... "Apply saved plugin settingsEdit","Discard old plugin settingsEdit", ...]
  PASS 1366x768 slot menu items ["Apply saved settings","Save plugin preset...","Load plugin preset..."]
  ```
  The same rows PASS at 1920x1080.
- Harness quirk (not an app bug, not scored): the row "could-not-restore notice shown" prints the Vintage Echo row's text, not the could-not-restore row. The "slot rows" line shows the fourth row with the correct could-not-restore notice, and the shots show it too.
- Boards: there is no board for the slot dialog (manager decision). Status language comes from PluginsV1.png (dot + word, amber/red for problems). Chips are compared against MixerV1/MixerV2. Layout stays the existing slot row.

### Images read (all in planning/app/shots/)
- 1366x768, all 7 themes (mirage, studio, hardware, light, gray, pink, hc): `uireview-daw-e4a-{states-top,states-end,menu,relink,savepreset,loadpreset}-<theme>-1366x768.png` (42 images).
- 1920x1080, mirage / light / hc: `uireview-daw-e4a-{states-top,states-end,menu,relink,savepreset,loadpreset}-<theme>-1920x1080.png` (18 images).
- Mixer: `uireview-daw-e4a-mixer-strip-1366x768.png`, `uireview-daw-e4a-mixer-strip-1920x1080.png`, `uireview-daw-e4a-mixer-chips-{mirage,light,pink,hc}-1920x1080.png`.
- Code read (to name causes, no changes): `src/renderer/src/components/music/PluginSlotSettings.tsx` (panel uses the shared `Section`), `src/renderer/src/ui/Layout.tsx` (`Section`, a collapsible header).

## Table 1: first-review findings (element | rule / first-review finding | app now | difference | severity)
| # | Element | Rule / first-review finding | App now | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Relink / Save preset / Load preset panels | Opened at the dialog bottom, off-screen at 1366, no focus for Relink / Load, title did not name the slot | Each panel opens inside the asking slot's row, under its notice (relink-*-1366: y 463–589 of 768; save/load: y 268–411). Focus goes to the first control (Relink: Cancel, because there are no candidates; Save: name field; Load: preset list). Cancel returns focus to the slot's ⋯ (harness PASS). Title: "Load preset into MirageStubGain (slot 1)". Same in all 7 themes and at 1920. | none | **fixed** |
| M2 | Damaged slot row | Plain text, no ⚠, no warn border | Shared warn Notice with ⚠, bold heading "Damaged plugin slot" and a warn row border, no buttons (states-end-*-1366, states-*-1920). Matches the other four states. | none | **fixed** |
| M3 | Mixer insert chips | Missing plugin looked like a running one | "● Mira…" has an amber dot (other version). "⚠ Stud…" is crossed out in warn (missing). "⚠ +3" is the overflow with problems. The tooltips are as listed above (mixer-strip both sizes, mixer-chips 4 themes). | none (chip text is small at 1920; see N-notes) | **fixed** |
| L1 | Notice action buttons | Inline after the last word | On their own line under the text (all shots) | none | fixed |
| L2 | Notice casing | "...: The saved settings" | "MirageStubGain: the saved settings of this plugin could not be restored." | none | fixed |
| L3 | Ctrl K labels | No "plugin" in Apply/Discard | "Apply saved plugin settings" / "Discard old plugin settings" (harness Ctrl K line). The row and menu keep the short labels (manager decision). | none | fixed |
| L4 | Panel action rows | Save stacked, Load without a gap | Both are [primary][Cancel] in one row with the same gap (savepreset-*, loadpreset-*) | none | fixed |
| L5 | Missing slot's Dry/wet | Full colour | Dimmed (label, slider, value) in all themes | fixed. Contrast side effect in Light / HC, see N1 | fixed |
| L6 | Whole dialog scrolls at 1366, title scrolls away | Shared Dialog | Unchanged (states-end-*-1366). At 1920 the dialog now also scrolls once a panel is open (see N3). | noted only (manager decision: shared Dialog) | note |
| L7 | Relink wording | "Relink it to a replacement" vs. no candidates | Unchanged: "No installed effect matches. Install the plugin or scan its folder in Plugins, then try again." | noted only | note |

## Table 2: new differences and UX check (element | rule | app now | difference | severity)
| # | Element | Rule | App now | Difference | Severity |
|---|---|---|---|---|---|
| N1 | Dimmed Dry/wet of a not-processing slot | All-themes gate: readable text in every theme. High contrast must not lower contrast. | In Light the "Dry/wet" label and "100 %" value of the missing slot are pale grey on white, well under 4.5:1 (relink/savepreset/loadpreset-light-1366 and -1920). In High contrast the same opacity dimming applies (states-top-hc). The slider stays operable, so it is not exempt as "disabled". | Readability of an operable control in Light and HC | low |
| N2 | Slot action panel header | ux-guidelines: no look-alike controls with different behaviour; one way to close | The panel title "▾ Save preset of … (slot 1)" is the shared `Section` toggle. Clicking it collapses the body and leaves a "▸ …" stub in the slot row. The panel stays open and focus is not handed back. Cancel closes it and returns focus to ⋯. These are two "hide" actions with different results. | Confusing second close path | low |
| N3 | Dialog with an open panel at 1920x1080 | Taskbar-safe / stable layout | With a panel open, the dialog grows past the viewport and jumps up (top y≈75 → 33), and its body scrolls. "Add effect" and Close move below the fold (relink/savepreset/loadpreset-*-1920). | Same root cause as L6 (shared Dialog, title/footer not fixed). Noted with L6. | low (note, shared Dialog) |
| N4 | Tooltip on the focused first bypass toggle | Tooltips must not cover content the user needs | When the first slot's bypass toggle has focus, "Active: click to bypass" covers the first slot's Dry/wet label (states-top-mirage-1366/1920, menu-mirage-1920). | Small overlap. Shared tooltip placement. | low |

| Topic | Finding |
|---|---|
| Duplicate controls | None new. Notice buttons, the ⋯ menu entries and Ctrl K call the same registry commands (one implementation). The menu repeats the notice's primary action (Apply saved settings). That is an allowed second access point. |
| Look-alike buttons, different behaviour | Only the Section collapse vs. Cancel (N2). |
| Priority tier | Primary: power, name, Remove, the notice's action. Secondary: ⋯ menu (presets). Rare: Ctrl K. Fits the philosophy. |
| Labels / tooltips | Chip tooltips are clear: "Missing plugin: Studio Plate Reverb. Audio passes through." / "MirageStubGain: saved settings from another version, not applied" / "3 more inserts, 1 could not be read, 1 not running". Minor: the "+3" count lists the damaged 5th slot both as "could not be read" and as "not running" (builder noted, hosted-limit count). The Ctrl K labels "Apply saved plugin settings" / "Discard old plugin settings" make sense out of context. |
| Next step obvious | Yes. Each state shows its next action as a button under the text. Damaged / newer slots say why there is no action (manager decision: no actions). |
| 1366x768 | All three panels are visible without manual scrolling, focus moves into them, and Cancel returns to ⋯ (harness PASS, shots). |
| Keyboard / focus | Focus rings are visible in all 7 themes (pink ring; HC white/pink). The menu's first item is focused when it opens. |
| Themes | All 7 readable apart from N1. Warn border, ⚠ and notice text are visible in every theme. Studio and Hardware look the same as Mirage in this dialog and in the app chrome (shared surfaces, same as the first review). |
| Standing rules | The menu row (File … Help) is present on every shot. Tokens: no raw colours seen. Taskbar-safe: the dialog and menus stay inside the window at both sizes. Help text stays out of the way: no hint paragraphs added, notices state facts. Honest UI: after Apply/Discard the notices disappear (harness "after apply + discard"). |

## Remaining work
Review-loop cap: no new fix task. N1–N4 (all low) are in `planning/queue-hold/3540a1c-POLISH-DAW-E4a-slot-ui.md` (Model: opus, Status: queued, done-when per item). N3 and N4 point at shared components (Dialog, tooltip). The hold file says to fix them there or record a manager decision, not to patch only this screen.

## Deviations
- Dirty paths on entry (not mine, not committed): package.json, package-lock.json, planning/CODEX-TASK.md (promoted task), planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, 8 `planning/app/shots/daw-e3b-*` PNGs, deleted queue files (runner promotions), untracked Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.
- No product code changed. No tests run besides the build and the harness: the task is review-only, and no code changed.

Manager: delete: none.
