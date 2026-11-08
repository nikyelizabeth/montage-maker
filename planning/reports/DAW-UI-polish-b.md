# DAW-UI-polish-b report
Agent: Claude
Result: partial

## What (commit 6a183c09)
- cp1: `npm run harness:shot -- --size WxH --scale N` runs planning/app/checks/daw-mixer-polish.mjs (size/scale are arguments, no env-var form). The check now also reports any button/label whose text overflows its box (track names must keep 48 px).
- First 1280x800 shot showed a real problem: track name button 35 px wide ("Au..."), and five stacked rows (Details, Style, Note, Hide, Pin) above the fader. Fixed: header 132 -> 176 px, name `flex: 1 1 64px; min-width: 48px`; new `.mx-tools` wrapping row for those five; mixer max-height min(66vh, 560px).
- cp2: scales 1, 1.5, 2 at 1280x800 and 3840x2160 at scale 1: `clipped: []`, all `pass` true. Shots in planning/app/shots/daw-mixer-polish-<size>-s<scale>.png.
- cp3: docs/help/music/images/daw-mixer-polish.png, referenced in basics.md. Other music images were not regenerated (unchanged areas).

## Checks (real output)
- dawReadability 2/2, musicStripLock 3/3, musicStripNote 3/3 pass; `npm run typecheck` clean; `npm run build` ok.
- Harness: 1280x800 s1, s1.5, s2 and 3840x2160 s1 all `noClipped: true`, `ioVisible/bandVisible/stripVisible/splitMoved: true`.

## Open / not done
- Known visual flaw: at 200% scale in a 1280x800 window the sticky In/Out row and number band overlay the M/S/L toggles until the mixer is scrolled (everything reachable, not clipped). Candidate fix: drop `position: sticky` from `.mx-io`/`.mx-band` when the strip is taller than the mixer.
- cp4: design note docs/spec/2026-11-07-daw-visual-identity.md and theme setting Mirage / Studio Dark / Hardware. Needs a persisted setting (settings schema is under src/main, which this task treats as read-only), so decide storage first (renderer-side preference like the mixer fader-top view preference is the safest).
- cp5: full `npm test` and `npm run build` once at the end.
- Task stays `Status: ready`; STATE in planning/CODEX-TASK.md is the handover.
