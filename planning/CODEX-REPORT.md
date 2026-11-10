# CODEX-REPORT: UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking

Agent: claude-opus
Result: done. **Verdict FAIL** (1 high, 1 medium).
Full report: planning/reports/UIREVIEW-ARCH-B2-vertical-slice-music-video-bar-docking.md

Journey: Music Video editing and docking work. No `combined-*` qa:ui row changed between B1 and B2.

High: with a song loaded at 1440x900, the studio bar overflows. "Export video" is clipped ("Expo"), and More and AI are off-screen (`planning/reports/fidelity/combined-playhead.png`). B2 evidence used only projects with no music. Whether this predates B2 is unproven.

Medium: the preview toolbar wraps its labels at 1024x768.

Checks I ran:
- `ux-combined-playhead.mjs`: 3 PASS (one playhead over video and song lanes).
- `ux-combined-bar-fit.mjs`: ALL PASS, but its fixture has no music.

Follow-up: `planning/queue/3503b-FIX-ARCH-B2-vertical-slice-music-video-bar-docking-review.md`. It is the single fix round and queues review 3503c.
