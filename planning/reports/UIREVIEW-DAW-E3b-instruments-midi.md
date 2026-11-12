# UIREVIEW-DAW-E3b-instruments-midi: Instrument picker in "Plugins on <track>" (3530c1)

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high, 4 medium, 4 low). Fix task queued: planning/queue/3530c1a-FIX-UIREVIEW-DAW-E3b-instruments-midi.md (the one allowed fix round), followed by review 3530c1b-UIREVIEW-FIX-DAW-E3b-instruments-midi (queued by the fix task, per its text).

## Journey status
Music Studio "instrument track -> choose a hosted plugin instrument -> hear it" is NOT complete in the app: the sandboxed host does not start (`launch-failed`, follow-up 3530ca, builder finding H1). No previously passing journey stage regressed: the built-in synth path is unchanged and the dialog states the track is silent. Findings below are honest-state and wording issues in the state that is reachable today.

## What I reviewed (images read myself)
- planning/app/shots/daw-e3b-instrument-ready-1366x768.png (Mirage, 1366x768)
- planning/app/shots/daw-e3b-instrument-crash-1366x768.png: pixel content identical in the dialog to the ready shot (host never started, no crash). The crash notice + Re-enable state of an instrument slot is therefore **untested**, not a pass.
- planning/app/shots/daw-e3b-failure.png (same dialog, Remove focused, Notifications panel open on the right)
- Comparison target: planning/app/shots/daw-e3a2-slot-ready-1366x768.png and planning/reports/UIREVIEW-DAW-E3a2.md (same PluginSlotsDialog); MixerV2.png is the token/typography reference (no board exists for the instrument picker, Flexible tier).
- Code read for wording/state only: src/renderer/src/components/music/PluginSlotsDialog.tsx lines 59-113, src/shared/commands.ts:154.
- Themes: only Mirage exists as evidence. Studio, Hardware, Light, Gray, Pink, High contrast are **untested** (see M4). No new shots taken: `npm run harness:instrument` shoots Mirage only and would reproduce the same refused state.

## Difference table
| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Instrument select label | Truthful current state | "Playing: MirageStubInstrument (choose to replace)" directly under "MirageStubInstrument could not start (launch-failed). The track is silent." (ready + failure shots). Code: `current?.status === 'ok'` (scan status, PluginSlotsDialog.tsx:113), not the runtime state | Says "Playing" while the slot is refused and the track is silent: contradictory, honest-UI rule | medium |
| M2 | Refusal note | Plain words, no internal codes | "could not start (launch-failed)" | Raw internal reason code shown to the user (builder L1 too). The owner UX check names this text explicitly | medium |
| M3 | Instrument vs Insert plugin selects | Look-alike controls with different behaviour are told apart | Two full-width selects with the same look one row apart: "Instrument" replaces the instrument in place; "Insert plugin..." adds an effect. The "..." on a select also suggests it opens another window. "(choose to replace)" is the only hint, and it is in the value text | Look-alike controls with different behaviour; label convention wrong ("..." on a select) | medium |
| M4 | All-themes evidence | Shots of the dialog with an instrument slot in all 7 themes (rule 2026-11-09 15:03) + the crash/Re-enable state | Mirage only; crash shot does not show a crash | Theme gate and crash state unreviewable; cannot SIGNOFF without them | medium |
| L1 | Level slider on a slot that does not run | Shown as not processing (like the grey bypass dot) | Full-brightness pink slider, "100 %", operable while the track is silent | Value is stored (not a dead control), but nothing signals it has no effect now | low |
| L2 | "Level" vs effect "Dry/wet" | Consistent wording | Instrument slot says "Level", effect slots "Dry/wet" | Correct distinction (an instrument has no dry signal); help page should say so. No change needed beyond help | low |
| L3 | "Instrument" tag | Readable tag | Small grey text "Instrument" in the slot header (~11 px), weaker than the 960 smp latency text in E3a2 | Tag barely reads as a tag; consider the shared Badge/Chip | low |
| L4 | Ctrl K | Command text covers what the dialog now does | `music.insertPlugin` "Insert plugin..." description: "insert a scanned effect, bypass it or change its dry/wet"; no mention of instruments, no separate "Choose instrument" entry | Instrument picker reachable only through the same dialog; description stale | low |

Matches E3a2 (no finding): dialog title "Plugins on Lead", shared Dialog/Button/Slider/Select, Close as primary action with focus ring, × close, dialog fully inside 1366x768 (about x 454-912, y 222-546), the bypass dot is grey/neutral on a refused slot (E3a2 M1 fix carried over correctly), "No scanned effects (open Plugins to scan)" shown disabled.

## UX table (owner philosophy 2026-11-08)
| Check | Result |
|---|---|
| Duplicate controls | None. |
| Look-alike controls, different behaviour | Instrument select vs Insert plugin select (M3). |
| Priority tier | Secondary (inside the strip's plugins dialog): right for a per-track instrument choice. |
| Unclear labels | "Playing: X (choose to replace)" (M1), "launch-failed" (M2), "Insert plugin..." ellipsis (M3); "Level" acceptable (L2). |
| Ctrl K / menu access | Via "Insert plugin..." only, description stale (L4). |
| 1366x768 | Fits; dialog leaves the piano roll and mixer visible. OK. |
| Keyboard / focus | Pink focus ring visible on Close (ready) and Remove (failure shot). OK in Mirage; other themes untested (M4). |
| All themes | Untested beyond Mirage (M4). |
| Help text out of the way | One short state line only; no paragraphs. OK. |
| Honest UI | M1 (and L1). |

## Deviations
None. No product code, no baselines, no SIGNOFF.md touched.

## Follow-ups
- planning/queue/3530c1a-FIX-UIREVIEW-DAW-E3b-instruments-midi.md (M1-M4 + L1, L3, L4; L2 help line).
- Crash/Re-enable shot of an instrument slot depends on 3530ca (sandboxed host starting); the fix task takes it if 3530ca has landed, otherwise records it as untested.
