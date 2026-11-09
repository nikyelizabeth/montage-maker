# Design decisions log (UX philosophy, owner 2026-11-08)

Every meaningful deviation from an approved board, and every Flexible-tier UX change, gets one entry. Newest first. Protected-tier items are never changed here; Approval-required items go to planning/design/OWNER-PROPOSALS.md instead.

Format:
## YYYY-MM-DD <studio/area> — <short title>
- Task: <queue id> · Commit: <hash>
- Board said: <...>
- We did: <...>
- Why better: <usability reason; cite REFERENCE-PATTERNS Pn / NN/g heuristic if relevant>
- Tier: Flexible
- Evidence: <shot paths read, interaction test, click count before/after>

## 2026-11-08 Music — one output meter (status-bar "Output" meter removed)
- Task: 3451yg1a FIX-UX-music-docked-mixer-and-meter-strip-review · Commit: see report
- Board said: MainV3 has one output meter strip under the transport; the status bar shows only text.
- We did: removed the status-bar "Output" level meter in the Music studio; the transport meter strip (12 bars + held peak dB) is the one output meter. The same output level stays in Audio setup (Output meter) and on the Master strip meter.
- Why better: two meters showing the same signal on one screen compete for attention (NN/g: aesthetic and minimalist design); nothing is lost.
- Tier: Flexible
- Evidence: planning/reports/fidelity/music-arrange-mirage-1440x900.png; ux-music-mix-shot "one output meter on screen".

## 2026-11-08 Music — playhead scrub track shares the meter row
- Task: 3451yg1a · Commit: see report
- Board said: one compact meter row under the transport, no extra bar.
- We did: the transport's playhead scrub control (click/drag/keyboard seek, loop range) is now a slim line in the meter row, to the right of the meter, instead of its own full-width bordered box.
- Why better: no empty-looking full-width box; the control keeps working and keeps its keyboard access.
- Tier: Flexible
- Evidence: music-arrange-*.png; ux-music-mix-shot "meter strip and scrub track are one compact row".

## 2026-11-08 Music — faders fill the mixer panel; "fader height" is now the minimum
- Task: 3451yg1a · Commit: see report
- Board said: MainV3 docked faders reach the bottom of the dock; MixerV2 faders fill the view.
- We did: in the docked mixer and the Mix view the fader + meter row grows to fill the panel height. The ⋯ menu "fader height" control (−, slider, +) keeps working and sets the smallest fader height (default 90 px = the minimum token); below it the panel scrolls instead of shrinking faders. The old "+70 px in the Mix view" rule is gone (filling replaces it).
- Why better: no unused space under short faders, and M/S + routing stay on screen at 1366x768.
- Tier: Flexible
- Evidence: music-arrange/mix shots at 1440x900 and 1366x768; ux-music-mix-shot checks.

## 2026-11-08 Music — insert-effects limitation notice is a dismissable banner
- Task: 3451yg1a · Commit: see report
- Board said: no raw sentences in the working UI; notices are shared banners.
- We did: same condition and text, shown with the new shared `Notice` (warning icon, tinted, padded, ✕). ✕ hides it for this app session (session storage, keyed by the text, so a different limitation shows again). Mix render still refuses on its own.
- Why better: readable, clearly a notice, and out of the way once read.
- Tier: Flexible
- Evidence: music-arrange-*.png; ux-music-mix-shot "insert notice uses the shared Notice".
