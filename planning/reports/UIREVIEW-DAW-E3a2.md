# UIREVIEW-DAW-E3a2: track plugin slot UI (3530a)

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 4 medium, 6 low). Fix task queued: planning/queue/3530a1a-FIX-UIREVIEW-DAW-E3a2.md (review-loop cap: this is the one fix round; no second review queued).

## Journey status
Music Studio "effect on a track -> play -> plug-in crash -> Re-enable" still works end to end in every theme at both sizes (harness below). The findings are about honest state display and command reachability, not data loss or a broken journey.

## What I reviewed
- Boards (read myself): planning/designs/concept/MixerV1.png (build target for Mix view) and MixerV2.png (newest). Neither board draws the "Plugins on <track>" dialog; the boards only show strip insert rows (tinted, full strip width, readable names: "De-ess", "Comp", "Chorus"). DialogsV1 is the dialog family the shared `Dialog` follows. So the dialog is judged on usability, theme correctness and the shared-component rule; the strip chips against MixerV1/V2.
- App: new review script `planning/app/checks/uireview-daw-e3a2-themes.mjs` (copy of the builder's harness:inserts, review only; isolated startFresh MM_DATA, test stub plugin only), run with
  `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e3a2-themes.mjs`
  -> `uireview-daw-e3a2: 98/100 passed`. The 2 FAILs are both `Ctrl K Insert plugin opens the dialog` (1366x768 and 1920x1080), see finding M3.
- Shots (planning/app/shots/), 7 themes (mirage, studio, hardware, light, gray, pink, hc) x 2 sizes (1366x768, 1920x1080) for each state:
  `uireview-daw-e3a2-ready-<theme>-<size>.png` (slot running, dialog), `-strip-ready-` (chips), `-crashed-` (Bypassed after a crash + Re-enable), `-strip-crashed-`, `-overflow-` (5 slots, "Not running: up to 4"); plus mirage only: `-strip-empty-`, `-dialog-empty-`, `-ctrlk-`, `-userbypass-`, `-strip-overflow-`.
- Images read myself: MixerV1, MixerV2, ready-mirage-1366, strip-ready-mirage-1366, crashed-mirage-1366, crashed-light-1366, crashed-hc-1366, strip-crashed-pink-1366, overflow-mirage-1366, userbypass-mirage-1366, crashed-gray-1920. Remaining themes checked through the per-theme measurements the script prints (dialog inside window, no overflow, no clipped text in the dialog, text colours per theme).
- "Adapted-layout notice" and "refusal message" (slotPlan `notice` / `rt.message`): not reachable with the stereo test stub and a Trusted scan, so not shot. The overflow note uses the same `.mu-plugslot-note` line and was reviewed instead. Recorded as untested, not as a pass.

## Measurements (from the script, real output)
- Dialog always inside the window: 1366x768 ready `{"x":506,"y":259,"w":354,"h":249}`, crashed `h":285`, overflow (5 slots) fits at both sizes (1920: `{"x":782,"y":233,"w":355,"h":615}`); no horizontal overflow, no clipped dialog text in any theme.
- Slot name colour per theme readable (mirage rgb(230,232,238), light rgb(27,30,38), hc rgb(255,255,255), pink rgb(251,234,243)); crash text rgb(224,160,48) on the dialog surface in mirage.
- Bypass toggle: 50 px wide when active, 34 px when bypassed (`"●","w":50` vs `"●","w":34`).
- Strip chip: `{"t":"MirageStubGain","w":52,"clip":true,"title":"MirageStubGain"}`; crashed: `"off":true,"deco":"line-through","title":"MirageStubGain (bypassed)"` (same as a user bypass); 5 slots: two names + `"+3"` (`title":"3 more inserts"`).

## Difference table (board / expected vs app)
| # | Element | Board / expected | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Slot bypass button after a crash | Slot shows it is not processing | Green "● ✓" selected, tooltip "Active: click to bypass", next to "Bypassed after a crash" (all 7 themes, both sizes; crashed-*.png) | Button says Active while the engine has force-bypassed it: contradictory state, and clicking it bypasses for real (an undo step) instead of re-enabling | medium |
| M2 | Slot bypass button on the 5th ("Not running") slot | Not running shown consistently | Green "● ✓" Active on a slot that does not run (overflow-*.png); its row also has no "960 smp" so the state is only in the small note | Same contradiction as M1 | medium |
| M3 | Ctrl K "Insert plugin..." | Command does what its name says or is shown disabled with a reason | Listed and enabled in Ctrl K (ctrlk-mirage-*.png: "Insert plugin... Edit"), but with no selected track it does nothing (`musicTrackCommands.ts:49`, `targetTrack` returns null; a new song has no selected track). Harness: `FAIL ... Ctrl K Insert plugin opens the dialog ""` at both sizes. Master chain is not reachable from the command at all | Honest-UI rule: an enabled command that silently does nothing | medium |
| M4 | Strip chip for a crashed plugin | Crash distinguishable from a user bypass (the crash is the thing the user must act on) | Struck-through, dimmed "Mirage..." identical to a user bypass; tooltip "MirageStubGain (bypassed)" (strip-crashed-*.png) | No warning cue on the strip; the user only learns of the crash from the bell (toasts are quiet while playing) or by opening the dialog | medium |
| L1 | Strip insert rows (MixerV1/V2) | Tinted rows across the strip width, names readable | 52 px chip "Mirage..." truncated even at 1920x1080 (title tooltip has the full name) | Name truncation at every size; tint weak | low |
| L2 | Bypass toggle | Same size in both states, power-style toggle like the strip M/S buttons | "●" glyph 50 px active / 34 px bypassed: the name jumps 16 px on every toggle (userbypass-mirage-1366.png) | Layout shift; glyph is not the app's usual on/off look | low |
| L3 | Latency text | Plain words | "960 smp" also shown while crashed/bypassed | Jargon; stale while not processing | low |
| L4 | Crash line | Warning look from the shared `Notice` (tone warn) | Plain amber text + Re-enable button, no icon | Not the shared warning component | low |
| L5 | Tooltip placement | Tooltip does not cover the state line | The bypass tooltip sits over "Bypassed after a crash" when the button is hovered/focused (crashed-*.png) | Covers the message it relates to | low |
| L6 | "+3" overflow chip | Says when an insert is not running | "+3" / "3 more inserts" while the 5th does not run | No hint on the strip that a slot is inactive | low |

MISSING (not failures): a board for the "Plugins on <track>" dialog itself does not exist (Flexible tier: builder used the shared Dialog/Button/Slider/Select/Notice); right-click menu on the slot (builder listed it as follow-up; dialog covers it).

## Usability table
| Check | Result |
|---|---|
| Discoverable | Strip chips open the dialog (mixer shown). Ctrl K lists "Insert plugin..." but see M3. Tools > Plugins scans. Help page music/plugins.md exists (builder). OK apart from M3. |
| Command registry / Ctrl K | Registered (`music.insertPlugin`, Edit, secondary tier). Enabled with no target -> M3. |
| Consistent with the built-in insert rows | Same chip row in the strip, same `off` style for bypass; crash not distinguished (M4). Dialog uses shared components. |
| Duplicate / look-alike controls | None found. |
| Next step obvious | After a crash: "Bypassed after a crash" + Re-enable is clear inside the dialog, contradicted by the green Active button (M1). |
| Small window 1366x768 | Dialog fits with 5 slots (covers the transport while open, acceptable for a modal). |
| All themes | Readable in all 7 at both sizes; light-theme amber crash text darker and still legible; hc borders present. No theme-specific failure. |
| Keyboard / focus | Focus ring visible on the bypass button (pink ring in all themes); shared Dialog handles Esc/trap. |
| Honest UI | M1, M2, M3. |

## Deviations
- New file `planning/app/checks/uireview-daw-e3a2-themes.mjs` (outside Owns; review tooling under planning/, same pattern as uireview-daw-e2-themes.mjs, no product change). No product code touched.

## Follow-ups
- planning/queue/3530a1a-FIX-UIREVIEW-DAW-E3a2.md (M1-M4 + cheap lows).
