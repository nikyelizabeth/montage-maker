# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-G2
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-G2
Owns: planning/reports/UIREVIEW-DAW-G2.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Music Studio "Plugins on <track>" dialog, Instrument group, new **Outputs** section of a multi-output hosted instrument (DAW-G2), and the linked mixer channel "<track> Output N".
Targets: there is no dedicated board for the Outputs section; judge it against the existing plugin dialog (planning/app/shots/daw-e3b-fix-dialog-*-1366x768.png, reviewed in UIREVIEW-DAW-E3b) and docs/spec/ux-guidelines.md.
Evidence: planning/app/shots/daw-g2-outputs-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (from `npm run harness:outputs`, planning/app/checks/daw-g2-outputs.mjs), help image docs/help/music/images/multi-output-instruments.png, report planning/reports/DAW-G2.md. If a needed shot is missing (e.g. the mixer with "Lead Output 2" scrolled into view, 1440x900, 150 % scale), extend the check script's shots only via a follow-up note — this task never changes code; run the existing check with `npm run harness:outputs`.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike controls with different behaviour; priority tier (Outputs is Secondary: inside the plugin dialog); unclear labels ("Output 2" vs plugin bus names); is the linked mixer channel discoverable after ticking (the mixer may need scrolling at 1366x768); keyboard/focus on the checkboxes; all 7 themes readable; the "turned on N outputs; ... silent" notice — builder note: it can show briefly while the instrument restarts after a tick (stale count until the host reports again); judge whether that flash is acceptable.

## Checkpoints
1. Read EVERY shot listed above yourself (Read the images) plus the E3b dialog shots. Check standing owner rules in planning/CURRENT-RULES.md (menu row, honest UI, tokens/typography, help text out of the way). Done when: every image is listed as read in the report.
2. Write planning/reports/UIREVIEW-DAW-G2.md: verdict PASS or FAIL, a difference table (element | reference | app | difference | severity high/medium/low) and a usability table. Done when: the report exists with both tables.
3. If any high or medium finding: write ONE fix task `planning/queue/35791a-FIX-DAW-G2-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer (music plugin dialog / mixer), planning/app/checks/daw-g2-outputs.mjs, docs/help/music, Depends: UIREVIEW-DAW-G2) listing every finding with done-when (re-shoot + Read the images + compare), plus the line that a review `35791b-UIREVIEW-DAW-G2-fix` follows it (review-loop cap: at most one fix round). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (already made by the builder, DAW-G2)
- Outputs section lives in the Instrument group of the existing plugin dialog (shared Section/Checkbox/Notice), shown only while the hosted instrument runs and offers more than one bus; Output 1 is fixed to the track (disabled, ticked).
- One output per row (block wrappers around the shared Checkbox; no new CSS).
- Linked channels are aux channels named "<track> Output N"; removing one never deletes clips; each change is one undo step.
