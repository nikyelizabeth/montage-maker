# UIREVIEW-DAW-CARRY-5c: Music mixer pop-out meters while playing
Agent: claude-opus
Result: done (verdict PASS, 0 high, 0 medium, 6 low)

Journey status:
- Musician multi-window: the Music mixer pop-out's strip and Master meters move while playing and read exactly like the docked mixer (L/R/RMS/Master identical to 0.01 dB, same zone colours, peak hold, clip latch); flat after stop; nothing stale after re-open. No journey stage regressed (review only, no product change).

What was done:
- Read MixerV2.png, the builder's shots, the help image and section, and 11 new reviewer shots (Mirage/Light/HC, 125/150 %, 1280x800, clip, stopped, re-opened, docked playing, editor while the pop-out plays).
- New evidence check planning/app/checks/carry5c-review-shots.mjs: `npm run build` OK, `planning/hw.ps1 check …carry5c-review-shots.mjs` 18/19 — the one FAIL is the reviewer's strict "held value after stop" comparison (docked -4.7 dB vs pop-out -6.6 dB; same behaviour, relay drops decaying frames) → low P4.
- Side-by-sides: planning/reports/fidelity/UIREVIEW-DAW-CARRY-5c-mixer-popout-playing.png, UIREVIEW-DAW-CARRY-5c-docked-vs-popout.png.
- Lows (no fix task): P1 strip meter style vs board (pre-existing MX-1), P2 Master stereo/M/S/output (pre-existing N7), P3 strip hold ticks stay after stop (both windows), P4 held value differs ~2 dB after stop, P5 InfoTip could mention meters, P6 150 % scroll in 900x600 (pre-existing N6).

No fix task queued (no high/medium). Manager SIGNOFF pending.
Pre-existing dirty paths on entry (not mine, not committed): planning/CURRENT-RULES.md, planning/MANAGER-DECISIONS/G1-studio-framework.md, planning/adr/ADR-001-…, planning/app/checks/lib/fresh.mjs, qa-ui-harness.mjs, ux-estimate-ai-shots.mjs, many planning/app/shots/*.png.
Full report: planning/reports/UIREVIEW-DAW-CARRY-5c.md.
