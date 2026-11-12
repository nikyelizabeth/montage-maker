# UIREVIEW-DAW-MC2b — Settings > Audio "Processing threads"

Agent: claude-opus
Result: done
Verdict: **PASS** (no high or medium difference; 5 low notes below, no fix task queued)

Journey status: unchanged — Music Studio playback / device setup journey still passes; this review changes no product code.

## Evidence read (images opened and inspected)
- planning/app/shots/mc2b-threads-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png — all 7 read.
- docs/help/music/processing-threads.md (+ images/processing-threads.png, processing-threads-light.png exist).
- Code read for behaviour the shots cannot show: src/renderer/src/components/music/AudioDeviceSetup.tsx:155-196, 544-566; src/shared/engineWorkers.ts:32-56; src/renderer/src/components/PreferencesDialog.tsx:595-602 (Settings > Audio & MIDI embeds the same AudioDeviceSetup); src/shared/settingsSections.ts:173; src/shared/commands.ts:135.
- Harness planning/app/checks/mc2b-processing-threads.mjs (builder run 20/20, quoted in planning/reports/DAW-MC2b.md): Ctrl K "Processing threads" opens Audio device setup; shared Select default Auto; options Auto / 1 (single) / 2..cores-1; note shown after a change and gone after re-open; `getEngineState.workers` 3 after choosing 4 threads; control visible with distinct fg/bg in every theme.
- No new shots taken: the existing 7-theme set covers the target; the missing states are noted as low (L4).

Target: no board; must look like the neighbouring Audio device setup fields + docs/spec/ux-guidelines.md.

## Difference table
| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| Field look | Same shared Select + InfoTip pattern as "Preview conversion quality" | Shared `Select` + `InfoTip`, right column of the same `mu-audio-grid` row; label, select height, chevron, (i) aligned with the left neighbour in all 7 themes | none | — |
| Grid alignment | Columns align with Driver/Output above | Left/right column edges match Input device / Sample rate; select ends before (i) exactly like the left field | none | — |
| Theme readability | Readable text, visible border/focus in Mirage, Studio, Hardware, Light, Gray, Pink, HC | Label and value "4" readable in all 7; HC has white borders; Light dark text on white; no clipping | none | — |
| Label | Clear, short | "Processing threads", options "Auto (recommended)", "1 (single)", "2".."N" | none | — |
| Pending-apply note | Says it applies at next device open | Neutral Notice "Applies the next time the audio device opens." (harness-verified text, appears/disappears correctly) | not in any shot (only DOM-verified) | low (L4) |
| Auto resolved value | User can tell what Auto chose | "Auto (recommended)" only; the get reply has `active` but the UI does not show it | small transparency gap; help page explains the rule | low (L1) |
| Priority tier | Advanced, not primary | Sits in the main grid of Audio device setup (itself a Settings/Ctrl K surface, not on any studio bar), next to the equally advanced "Preview conversion quality" | consistent with neighbour; both could later move under "Advanced: latency & dropouts" | low (L2) |
| Hint text | No long hint in working UI | Explanation only in the (i) InfoTip and help page | none | — |
| Option range vs engine clamp | Same ceiling everywhere | UI offers up to logical-1 threads (cores-2 workers); `resolveEngineWorkers` clamps an explicit value to logical-1 *workers* (= logical threads) | a value saved on a bigger machine can run 1 thread more than this machine's own menu offers; harmless, but help "Limits" wording slightly loose | low (L3) |
| Keyboard/focus | Native select keyboard, visible focus ring | Shared Select (native `<select>`) → Tab/arrow keys work; focus ring visible on the Driver select in every shot (same component); no shot with focus on Processing threads itself | not shown directly | low (L5) |

## Usability table (ADDENDUM-UX-DESIGN-PHILOSOPHY)
| Criterion | Result |
|---|---|
| Discoverable | Yes: Ctrl K "Processing threads" (settings catalog entry + Audio device setup command description), Settings > Audio & MIDI (same component), help page linked from README/devices.md |
| Organised / tier | Advanced setting inside the device dialog; acceptable (L2) |
| Consistent | Same Select/InfoTip/Notice components and layout as neighbours; no one-off controls or raw colours |
| Efficient | One select, saved immediately, no extra confirm |
| Honest | Value reaches the service: harness `getEngineState.workers === 3` after choosing 4 threads and re-opening; note until then. UI counts threads incl. the audio thread consistently with help |
| Help out of the way | Yes, InfoTip + help page only |
| All themes | 7/7 readable |

## Low notes (not queued as a fix round; for a later polish pass)
- L1: show the resolved count next to Auto, e.g. "Auto (recommended) — 9 threads now", from the existing `active` field.
- L2: consider moving Processing threads and Preview conversion quality into "Advanced: latency & dropouts" when that panel is next reorganised.
- L3: align `resolveEngineWorkers` explicit clamp (logical-1 workers) with the menu ceiling (logical-2 workers), or reword help "Limits".
- L4/L5: next harness touch could add one shot with the note visible and one with focus on the field (and Auto selected).

## Follow-ups
None queued (PASS; review-loop cap — lows go to a later polish pass). Manager writes the SIGNOFF line.

## Deviations
None. No product code, tests, baselines or SIGNOFF touched.
