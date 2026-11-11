# UIREVIEW-DAW-ASIO2c-settings-audio

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **FAIL** (0 high, 3 medium, 6 low). One fix task queued: `planning/queue/3513ba1a-FIX-DAW-ASIO2c-settings-audio-review.md` (single fix round, review-loop cap 2026-11-10 04:20).

Journey status: no journey changed (review only, no product code touched).

## Scope and evidence
Screen: Music studio › Audio device setup (Settings › Audio) after DAW-ASIO2c: Round-trip latency row, "Measure round trip…" + ? tip, no-loopback notice, ASIO "Output channels" pair Select. No board exists; judged against docs/spec/ux-guidelines.md, the shared components (Select/Button/InfoTip/Notice), CURRENT-RULES owner rules (help text behind ?, warn vs error tone, honest UI, all-themes gate, priority tiers) and the fixed rows of UIREVIEW-DAW-ASIO2b.

Shots I read myself (planning/app/shots/):
- `asio2c-roundtrip-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png` (7): real dialog over Music studio, real WASAPI device, after Measure with no cable.
- `asio2b-asio-mirage-1366x768.png`, `asio2b-asio-rows-mirage-1366x768.png`, `asio2b-asio-rows-hc-1366x768.png`: test page with Preview ASIO state (Output channels Select, Driver settings…, Measure round trip…).
Source cross-check (read only): `AudioDeviceSetup.tsx:492-532`, native `Main.cpp:1950` (ASIO opens only the chosen output pair).
No 1440x900 2c shots exist. I did not take any because the check plays a real click on this PC's output and the verdict does not depend on it. The gap is listed below (row 8).

## What passes
- Priority tier: Measure is a secondary shared Button, after the facts, not in the studio bar. Correct tier. Not duplicated anywhere else.
- Help text: the cable instruction sits behind the shared InfoTip ("i"), not as a paragraph. Owner rule 2026-11-08 02:29 is met.
- Notice tone: no-loopback is a warn-tone Notice (amber border, ⚠). It is readable in all 7 themes, and Light shows the cream warn band. HC shows the amber outline. It is not in error tone, so 2b row 4 does not regress.
- Honest state: the row says "Reported: 20 ms" (WASAPI) / "Reported: 48.2 ms" (ASIO preview). Nothing is stored after a failed measurement. The Output channels Select is disabled for a single pair and still shows the real value.
- 2b fixed rows hold: typographic "…" (source uses U+2026), test tone + meters on one row at 1366, short "Input"/"Output" meter labels, shared Select/Button, warn-tone notices.
- All themes: row text, button, i-icon and notice are readable in Mirage, Studio, Hardware, Light, Gray, Pink and HC. Nothing is clipped or invisible.
- 1366x768: the round-trip row, Measure and the notice are visible together in one scroll position.

## Differences

| # | element | expected | app | difference | severity |
|---|---|---|---|---|---|
| 1 | Measure tip + no-loopback notice text with an ASIO pair other than 1/2 | The text names the output the click actually plays on | The tip always says "Connect output 1 to input 1…" and the notice says "Connect output 1 to input 1 and try again." ASIO opens only the chosen pair (Main.cpp:1950), so with "Output 3 / Output 4" the click plays on output 3 | The instruction is wrong for multi-pair drivers. A user who follows it gets a guaranteed failure (honest UI) | medium |
| 2 | "Measure round trip…" action flow | The "…" promises a further step, and the user should learn about the cable before anything plays. ux-guidelines: an action that sends sound to the speakers is not a surprise | One click immediately plays a −6 dBFS click on the open outputs. The cable requirement is only in the hover tip, and the user learns it after failing ("No loopback signal found") | Next step is not obvious. The ellipsis implies a confirmation step that does not exist, and the click goes to speakers or headphones without warning | medium |
| 3 | "Output channels" layout (ASIO) | Same pattern as the neighbouring facts ("Input channels" is a label-left fact row), or a normal-width field in the 2-column grid | Label-above Select stretched across the full dialog width (226→1126 px) for the 12-character value "Output 1 / Output 2", directly under the label-left facts list | Inconsistent layout between Input and Output channels, and wasted width | medium |
| 4 | Disabled Output channels Select | A disabled control tells the user why (tooltip / InfoTip) | Greyed-out Select with no reason ("this driver has one output pair") | Unexplained disabled state | low |
| 5 | Measure placement | The action sits next to the value it changes | The button is 2 rows (WASAPI) or 4 rows (ASIO) below "Round-trip latency", after the Dropouts, Input channels and Output channels rows | Weak proximity; the label compensates | low |
| 6 | Measured state evidence | One shot shows "Measured: X ms (date)" (the test-hook loopback cable exists: openNullDevice.loopbackDelayFrames) | Only the Reported + no-loopback state is shot | Evidence gap: the success state is never seen in the UI | low |
| 7 | Studio and Hardware themes | Visible theme identity in the dialog | asio2c studio/hardware shots match Mirage pixel for pixel (same as 2b row 10, left in queue-hold/3513b1b) | Persisting; not new in 2c | low |
| 8 | Evidence at 1440x900 + keyboard | 2c rows shot at 1440x900 too; Tab reaches Measure and its i-tip | Only 1366x768 2c shots; no keyboard walk of the new controls | Evidence gap | low |
| 9 | Dropouts per minute in shots | Deterministic in shots (2b row 12) | 3 / 2 / 1.7 / 2.4 across the 7 real-device shots | Real device xruns, so this is shot nondeterminism, not a product defect | low |

## UX check (owner philosophy 2026-11-08)

| check | finding |
|---|---|
| Duplicate controls | None. Measure exists once. Driver settings… and Measure round trip… are different commands with clear labels. |
| Look-alike buttons, different behaviour | Driver settings… (opens the driver panel) and Measure round trip… (plays a sound right away) look the same and both end in "…". Only the first actually opens more UI (row 2). |
| Priority tier | Correct: Measure is secondary. |
| Labels / tooltips | Tip text is clear but wrong for pairs other than 1/2 (row 1). The disabled pair Select has no reason (row 4). |
| Next step obvious (cable?) | No. The cable is mentioned only in the hover tip and after a failure (row 2). |
| Clutter vs wasted space | Full-width single-pair Select wastes space (row 3). The rest is compact. |
| 1366x768 | Usable. Row, button and notice fit in one view. |
| Keyboard / focus | Not shown in the 2c evidence (row 8). Uses shared Button/InfoTip, which are focusable by construction. |
| Every theme readable | Yes, all 7 themes. Studio and Hardware are identical to Mirage (row 7, known). |

## Fix task
`planning/queue/3513ba1a-FIX-DAW-ASIO2c-settings-audio-review.md` covers rows 1-6 and 8, each with a done-when (re-shoot + Read the images + compare). Row 7 already sits in queue-hold/3513b1b, and row 9 is real-device data. This is the single fix round; anything left after it goes to queue-hold, not a second review.

## Commits
See the CODEX-LOG.md line for this task.
