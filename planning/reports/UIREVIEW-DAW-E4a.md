# UIREVIEW-DAW-E4a: plugin slot settings states (DAW-E4a / DAW-E4a2)

Agent: claude-opus
Result: done
Verdict: **FAIL** (no high findings; 3 medium; fix task `planning/queue/3540a1a-FIX-DAW-E4a-review.md` queued; review-loop cap: this is the one fix round, then one re-review)

Reviewer did not build this UI. I looked at every image named below myself.

## Journey status
Music Studio, hosted plugins: songs whose plugins are missing, from another version, or have unreadable settings open and play. Every state now shows a readable notice and an action in all 7 themes. Nothing in this review blocks the journey. The findings are about where things appear and whether they are easy to find.

## What was reviewed and how
- Builder report: planning/reports/DAW-E4a2-plugin-state-ui-and-incheck.md (commits 7272bf51, 1f1c2ff6, fa66dd16 on develop).
- Code read (to name causes, no changes): src/renderer/src/components/music/PluginSlotsDialog.tsx, PluginSlotSettings.tsx, src/shared/plugins/slotActions.ts, pluginState.ts (`slotView`, `relinkCandidates`), src/renderer/src/ui/Controls.tsx (`Menu`).
- New shots: I wrote a review-only harness, `planning/app/checks/uireview-daw-e4a.mjs`. It runs a test instance with isolated MM_DATA, puts the project in the run's temp work folder and copies the stub VST3 to a test folder. It patches ONE audio track with five slots: other plugin version (0.0.9 vs installed 0.1.0), missing plugin, old settings kept from a relink, saved settings the plugin rejects (could not be restored), and a damaged slot entry. It then shoots the dialog (top + scrolled end), the ⋯ slot menu, the Relink panel, Save preset and Load preset in all 7 themes at 1366x768 and 1920x1080, plus the mixer strip, Ctrl K and the result of Apply/Discard.
  Run: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs` (verbatim final line of the second run: `uireview-daw-e4a: 27/28 as expected`). The first run's two preset-panel misses were a harness bug: a synthetic click never sends the pointerdown that dismisses the menu, so the menu toggled closed. I fixed it in the script; it was not an app bug.
  Key output lines (verbatim, second run):
  ```
  PASS 1366x768 slot rows [{"status":"version-differs",...},{"status":"missing",...},{"status":"ok",... "Keeps the settings of Vintage Echo from before the relink.Discard old settings"},{"status":"ok",... "The saved settings of this plugin could not be restored. ..."},{"text":"This plugin slot could not be read. It is kept unchanged and passes audio through. (plugin reference is not an object)"}]
  PASS 1366x768 slot menu items ["Apply saved settings","Save plugin preset...","Load plugin preset..."]
  PASS 1366x768 save preset panel opens from the slot menu ""
  NOTE 1366x768 load preset panel lists the preset ""
  PASS 1920x1080 load preset panel lists the preset "▾ Load preset into MirageStubGain Preset Choose a preset Warm half gain Load presetCancel"
  PASS 1920x1080 Ctrl K lists plugin slot commands [... "Save plugin preset...Edit","Load plugin preset...Edit","Insert plugin...Edit","Relink plugin...Edit","Apply saved settingsEdit","Discard old settingsEdit", ...]
  PASS 1920x1080 after apply + discard [{"status":"ok","text":"● MirageStubGain 960 smp ⋯ Remove Dry/wet 100 %"}, ...]
  ```
- Shots (planning/app/shots/): `uireview-daw-e4a-{states-top,states-end,menu,relink,savepreset,loadpreset}-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1920x1080}.png`, `uireview-daw-e4a-{mixer-strip,ctrlk-mirage,after-apply-discard-mirage}-{1366x768,1920x1080}.png` (90 PNG).
  Images I read: states-top mirage/light/pink/hardware 1366, states-end mirage/hc 1366, menu mirage 1366, relink mirage 1366, savepreset mirage 1366, loadpreset mirage 1366, states-top gray 1920, loadpreset light 1920, mixer-strip 1920, ctrlk-mirage 1366.
- Boards: INDEX.md has no board for the plugin slot dialog. PluginsV1.png (plug-in manager) and MixerV1.png (mix view, insert chips) are the nearest. I compared against their status language: a coloured dot plus a word, red/amber for problems, and status visible in the list without opening anything.

## Difference table (element | board / rule | app | difference | severity)
| # | Element | Board / rule | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Relink / Save preset / Load preset panels | ux-guidelines: an action's UI appears next to what it acts on; next step obvious at 1366x768 | Each panel appears at the very bottom of the dialog, below "Add effect", whatever slot asked for it. At 1366x768 with a few slots it opens below the fold. Relink and Load preset neither scroll into view nor take focus; only Save preset does, via its TextField's autoFocus (loadpreset-mirage-1366: click → nothing visible changes, focus stays on ⋯). The title "Load preset into MirageStubGain" does not say WHICH of three MirageStubGain slots. | Clearly visible: clicking a slot action looks like it did nothing at the default small window. | medium |
| M2 | Damaged slot row ("This plugin slot could not be read...") | Same notice style as the other slot states (shared Notice tone warn, ⚠ icon) | Plain text in a bare row: no ⚠, no warn border, no plugin/heading line (states-end-mirage/hc-1366, states-top-gray-1920). It is the only problem state that does not look like a problem. | Inconsistent with the four other states and with PluginsV1's red/amber problem rows. | medium |
| M3 | Mixer strip insert chips for a missing plugin | PluginsV1/MixerV1: problem status visible in the list (coloured dot + word) without opening anything | The "Studio ..." chip of the missing Studio Plate Reverb looks the same as the running MirageStubGain chip (mixer-strip-1920). The only cue is inside the Plugins dialog. Builder listed this as low; I rate it medium because a song opened on another PC gives no hint in the mix that a plugin is missing. | Problem state not discoverable in the strip. | medium |
| L1 | Notice action buttons | Button on its own line or right-aligned | The button sits inline after the last word, e.g. "them. [Apply saved settings]", "the plugin. [Relink plugin...]", so the text wraps around it (all shots). Builder noted this. | Visual. | low |
| L2 | Notice text casing | Same sentence style | "MirageStubGain: the saved settings come from..." vs "MirageStubGain: The saved settings of this plugin could not be restored." | Wording consistency. | low |
| L3 | Ctrl K labels | Command labels make sense out of context | "Apply saved settings" and "Discard old settings" in Ctrl K do not say "plugin" (ctrlk-mirage-1366); the other three do. | Ambiguous in the global list. | low |
| L4 | Preset panel action rows | Shared dialog action row (spacing, order) | Save preset: Save and Cancel stacked vertically. Load preset: Load and Cancel side by side with no gap (loadpreset-light-1920). | Inconsistent between two sibling panels. | low |
| L5 | Missing / not-running effect slot's Dry/wet slider | UIREVIEW-DAW-E3b L1: a not-processing instrument level is dimmed | The missing slot's Dry/wet slider stays fully coloured and active-looking; instrument levels are dimmed in the same case. | Consistency with the built-in insert rule. | low |
| L6 | Dialog scrolling at 1366x768 | Title and footer stay fixed | With 5 slots the whole dialog scrolls, title included ("Plugins on Audio 1" scrolls away, states-end-mirage-1366). Probably shared Dialog behaviour (size M), not specific to this task. | Check in the shared Dialog; do not fix only here. | low |
| L7 | Relink candidates | Notice says "Relink it to a replacement plugin" | The panel only offers the same id / name / vendor (by spec section 10), so with another effect installed it says "No installed effect matches". The empty text tells the user what to do. | Wording only. | low |

Unconfirmed (verify in the fix task, not scored): in the 1366x768 run the Load preset panel was not detected within 8 s after "Load plugin preset..." from the ⋯ menu. In the 1920x1080 run, with the same steps, it opened and listed the preset. It may be harness timing. Because of M1 the panel would be off-screen anyway.

## Usability check
| Topic | Finding |
|---|---|
| Discoverable | Each state has its own notice with the next action on a button (good). The problem is not visible from the mixer (M3). Panels appear away from their slot (M1). |
| Ctrl K | All five commands are registered and found by "plugin" (Edit group): Save plugin preset..., Load plugin preset..., Relink plugin..., Apply saved settings, Discard old settings. With a slot focused they act on it, else on the first slot that offers the action (builder report; Apply/Discard verified in the harness). |
| Slot menu | ⋯ button with aria-label "MirageStubGain on Audio 1: settings", title "Plugin settings", aria-haspopup=menu. It lists only the actions that apply (version-differs slot: Apply saved settings / Save / Load preset). Right-click opens the same entries. Good. |
| Consistent with the built-in insert slot | Same row layout (power, name, latency, ⋯, Remove, Dry/wet). The missing slot's power toggle shows not processing (builder fix confirmed in shots). The Dry/wet slider is not dimmed (L5). |
| Duplicate controls | None: notice buttons and menu entries call the same registry commands (one implementation). |
| Honest UI | Apply saved settings and Discard old settings remove their notice after the click (after-apply-discard shots). Missing plugin says audio passes through, and the builder's check measured that. |
| Themes | All 7 themes, both sizes: notice text readable, warn border and ⚠ visible, buttons and focus ring visible (light, hc, pink, gray checked by eye). In this dialog Hardware and Studio look almost the same as Mirage; that is expected for shared surfaces. |
| 1366x768 | Works, but needs scrolling with several slots; see M1 / L6. |

## MISSING items
None. Every state named in the task is built: missing, corrupt, other version + Apply saved settings, could not be restored, Relink, Discard old settings, preset save/load.

## Fix task
`planning/queue/3540a1a-FIX-DAW-E4a-review.md` (Opus) covers M1–M3, plus L1–L5 where they are cheap in the same files. The re-review `3540a1b-UIREVIEW-DAW-E4a-fix` is written by the fix task after its fix (review-loop cap: one fix round, then one re-review; anything left goes to queue-hold).

## Deviations
- `planning/app/checks/uireview-daw-e4a.mjs` is outside this task's Owns line (report + shots only). Shooting the states the task names needs a script, and the builder's check covers only the missing/relink state at one size. It is review tooling only: no product code, isolated data, no shared fixture. It is committed with the shots so the re-review can re-run it.
- I ran `npm run build` before the shots because develop had moved after the builder's build (lane B merge de2645f8).
- Dirty paths on entry (not mine, not committed): package.json and package-lock.json (version 1.6.10 bump), planning/CODEX-LOG.md, planning/CODEX-TASK.md (the promoted task), planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, 8 `planning/app/shots/daw-e3b-*` PNGs, deleted queue files (runner promotions), and untracked Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.

Manager: delete: none.
