# Task

Status: hold
Model: sonnet
Agents: claude
Id: POLISH-ST6c-timecode-sync
Release: 1.6.11 (visual polish v5 backlog)
Lane: A
Size: small
Depends: UIREVIEW-ST6c-fix
Owns: src/renderer/components/music/TimecodeSyncSetup.tsx, src/renderer/styles.css (.mu-sync* rules only), docs/help/music/timecode-sync.md, docs/help/music/images/timecode-sync*.png, planning/app/checks/st6c-timecode-sync.mjs, planning/reports/POLISH-ST6c-timecode-sync.md
Must-not-touch: src/shared/, native/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
These are the low items left by planning/reports/UIREVIEW-ST6c-fix.md (verdict PASS). Polish only: change no behaviour, settings or testIds. Target board: planning/designs/concept/SettingsV2.png, LATENCY TEST card (bottom of the Audio & MIDI pane).

## Checkpoints
1. Help wording: in docs/help/music/timecode-sync.md step 4, change "tick **Send LTC (leader)**" to "turn on **Send LTC**". Done when: grep finds no "tick **Send LTC" in the file.
2. Warning notice alignment: the main-mix Notice in the SEND LTC card must line up with the field grid's left and right edges (today it is inset about 12 px on each side). Board region: the latency card, where content spans the card's inner width. Done when: the harness layout assertion shows notice left = first field left and notice right = last field right (±1 px).
3. Status chip size: the Badge chip text in the footer should not look smaller than its detail text. Use the shared Badge size that matches body text, or make the details text the same xs step. Do not create a new one-off. Board region: the "Round trip 11.2 ms" line next to the LATENCY TEST eyebrow. Done when: chip and detail text have the same font-size (check reads computed styles).
4. Disabled Test loopback reason: when Follow is not LTC or Send LTC is off, show a short reason. Either put it in the button's tooltip ("Needs Follow LTC and Send LTC on") or put a neutral chip in the footer. Do not add a hint paragraph (owner rule: help text stays out of the way). Done when: the harness reads the tooltip/aria-description in the Follow = Off state.
5. Optional, only if it fits without new components: move the status chip + Test loopback into a section-level row that reads as part of the cards (the board has the action inside the card header). Skip this if it would reopen the grouping that the fix round settled.
6. Re-shoot st6c shots (7 themes at 1366x768 + mirage at 1440x900, follow-off) and refresh the help images. Self-review against the board in the report (size small: no separate UIREVIEW). Run typecheck + the full npm test (CSS change, manager rule 2026-11-10 00:50).

## Manager decisions (from the UIREVIEW)
- Follow = Off keeps Frame rate + Start offset with one empty end cell. Accepted; do not change it.
- The uppercase "TIMECODE SYNC" heading stays (earlier manager decision).
- The Send LTC switch keeps its hidden label "Send LTC (leader)" and testId sync-leader-on. The card eyebrow is the visible label.
- Studio, Hardware and Mirage look nearly the same in the Settings dialog. That is shell-level and out of scope here.
