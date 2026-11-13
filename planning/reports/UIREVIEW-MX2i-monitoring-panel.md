# UIREVIEW-MX2i-monitoring-panel (Agent: claude-opus)
Result: done. Verdict: **FAIL** (0 high, 5 medium, 5 low) -> one fix task queued: planning/queue/3586b4e1a-FIX-MX2i-monitoring-panel-review.md.

Independent review. I did not build this screen. Product code was not changed.

## Evidence I read
- App shots (Read each image): planning/app/shots/mx2i-monitor-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png.
- Reference boards (Read): planning/designs/concept/MixerV2.png. No board shows a monitoring section (as the task says), so I judged it on consistency and usability.
- Code: src/renderer/src/components/music/MonitorPanel.tsx (whole render), Mixer.tsx:849-855 (Tools disclosure), src/main/audio/monitorControl.ts talkback logic (:228-234), planning/app/checks/mx2i-monitor-panel.mjs, builder report planning/reports/MX2i-monitoring-solo-feedback-ui.md, DESIGN-DECISIONS.md 2026-11-13 entry.
- No re-shoot: the review has no Owns over the check script, and the missing states (Talkback box, sends, feedback alert, "No output" cue, 1440x900/150%) are better shot by the fix task's updated check. I reviewed those states from the code only, and I say so for each one below.

## What is good
- Placement in the mixer Tools disclosure, next to Record inputs, is a sensible "Advanced" tier choice and avoids a new navigation surface (recorded decision).
- Uses only shared Switch / Slider / Select / SegmentedControl / Button / Checkbox and the existing tokens. Accent toggles, slider thumbs, mono dB readouts and box borders match the strip and transport look of MixerV2/MainV3.
- All 7 themes are readable: labels, switch on/off states, slider tracks, the select and the box borders are visible in mirage, studio, hardware, light, gray, pink and high contrast. Nothing is clipped horizontally at the 389 px dock width.
- Safe defaults: hearing limiter on at -6 dB, mute on feedback on, Talk is disabled until a mic is chosen.
- Ctrl K has 4 commands (Speakers dim / Mono check / Mute speakers / Talkback on/off), confirmed by the builder's check output.
- Menu row, brand and studio bar are unchanged in every shot.

## Difference / usability table
| # | element | reference | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Tools disclosure title (Mixer.tsx:850) | the label should name what is inside (UX philosophy: discoverable) | "Tools: recorder, metronome, tuner" | Monitoring and Controller mapping are inside, but the title does not mention them. A user looking for headphone mixes or talkback has no clue to open Tools. Ctrl K covers 4 toggles only, not cue mixes. | medium |
| 2 | Cue mix with "No output" (default outL -1) | the next step should be obvious; no silent dead end | the select shows "No output" and the level, mute and limiter controls all work, with no hint | Someone can set a full cue mix and hear nothing, with no explanation. Needs a short inline status ("Not sent anywhere: choose an output") or a disabled look for the rest of the box until an output is chosen. (code read; the shot has Out 3/4 because the check set it) | medium |
| 3 | Cue sends when the recorder has no inputs (MonitorPanel.tsx:99) | same | no send rows and no message | The cue has no sources, so it is silent, and nothing says why. Needs one muted line: "Add record inputs to send them to this cue" (or similar) when `inputs === 0`. (code read) | medium |
| 4 | Talk button: hold, latch and focus (MonitorPanel.tsx:112-118) | a momentary control must never stick on | key down = press, key up = release; pointer leave releases; no blur handling | If focus leaves while Space/Enter is held (Alt+Tab, a dialog opens, the window loses focus), keyup never arrives at the button, so talkback stays on (mic into the cues, speakers dimmed). Needs an onBlur release plus a window `blur` release when momentary. Also, when "Talk" is disabled there is no title saying why ("Choose a talkback mic first"). (code read) | medium |
| 5 | Label tooltips: Mono check, Mute speakers, Mute on feedback, Latch, Pre, Alt, Main trim | owner rule: explanations go in tooltips or the help page, not in long text | only Dim, Hearing limiter and Pre have a `title`; Pre says "Before the input's monitor fader" | "Latch", "Mono check", "Alt" and "Mute on feedback" are jargon with no tooltip. "Pre" alone is terse; the tooltip should say what it is before and why you would use it (the cue level does not follow the track fader). Add short titles. A `?` popover to monitoring.md would also help. | medium |
| 6 | Panel height at 1366x768 | clutter vs wasted space | the panel is about 784 px tall in a 389 px dock; in every shot the Talkback box is below the fold and the top (heading row) is partly scrolled | It works, but it is long. The three boxes should be collapsible (shared disclosure) or Talkback collapsed by default so Speakers and Cue fit together. Not a blocker. | low |
| 7 | "Cue mix" label typography | labels in the same box share one style | "Cue mix" uses the small SegmentedControl label; "Output", "Cue level" and "Limiter ceiling" are larger | The type size is mixed inside one box (visible in all shots). Use the same label style, or put "Cue mix" as the box heading. | low |
| 8 | Speakers Main/Alt segment label | consistent with Cue mix | the Cue segment shows its label; the Speakers segment does not (no showLabel) | The two segmented controls in the panel use different label styles. The "Speakers" box has no visible heading, so Main/Alt is unexplained. | low |
| 9 | Box headings | MixerV2 sections are named (SENDS, GR, WIDTH...) | the Speakers and Talkback boxes have no visible title (only aria-label); the Cue box has one through its segment label | Add short box headings (Speakers / Cue mix / Talkback) in the same small caps style as the MixerV2 section labels. | low |
| 10 | Evidence coverage | the UI fidelity gate: every new state is shot | shots cover only Speakers and the top of Cue | No shot shows the Talkback box, the send rows, the feedback alert, the "No output" cue, the latency readout, 1440x900 or 150%. The fix task's check must shoot these. | low |

Not findings: the hardware and studio skins look almost the same as mirage across the whole app in these shots. That is a theme-level matter, not this panel's.

## Checked owner rules
- Menu row present: yes. Brand mark: yes. Tokens/shared components: yes. Honest UI: every control reaches main state (Dim round-trip and cue output confirmed in the builder's check); AFL/PFL is not claimed (correct, deferred to 3586b4ea). Help text kept out of the way: yes (no hint paragraphs). Private Browsing wording: not applicable.

## Follow-up
- planning/queue/3586b4e1a-FIX-MX2i-monitoring-panel-review.md (findings 1-10; review-loop cap: this is the only fix round, and further polish goes to queue-hold).

## Manager
- SIGNOFF line: manager only, after the fix task.
