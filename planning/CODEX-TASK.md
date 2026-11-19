## STATE (updated 2026-11-19 by claude-opus)
Last commit: 75efb61af REVIEW-1.6.16: full code + security review ... (claude-opus)
Done: review (main/IPC/security direct; 2 Sonnet sub-reviews), findings verified, report, FIX file queue-hold/0200z1m-FIX-REVIEW-1.6.16-ml.md
Next action: none (task done); manager moves 0200z1m FIX into queue before PREP-1.6.16 (contains HIGH H1 burn-in misalignment)
Failing: none (review only; no tests run)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: REVIEW-1.6.16
Release: 1.6.16
Lane: A
Size: large
Depends: R14-beats, R14-beats-overlay-import, UIREVIEW-R14-beats-overlay-import, FIX-R14-beats-overlay-import-review, R14-analysis-NF6-ui, UIREVIEW-R14-analysis-NF6-ui, FIX-R14-analysis-NF6-ui-review, R14-exchange, R14-exchange-ui, UIREVIEW-R14-exchange-ui, FIX-R14-exchange-ui-review, FIX-exchange-raw-key-and-ipc-layer, R14-modulation-video, R14-modulation-video-b, UIREVIEW-R14-modulation-video-b, FIX-ffmpeg-graph-file-option, R14-modulation-video-c, UIREVIEW-R14-modulation-video-c, FIX-R14-modulation-video-c-review, R14-cut-beat-K7, R14-cut-beat-K7-ui, UIREVIEW-R14-cut-beat-K7-ui, FIX-R14-cut-beat-K7-ui-review, R14-music-remix-to-length, R14-fit-to-length-ui, UIREVIEW-R14-fit-to-length-ui, FIX-R14-fit-to-length-ui-review, R14-flags-audit, R14-anchor-ui, R14-anchor-ui-shots, R13-CM-5-lyrics-word-timing, R13-CM-6-vertical-square-versions, R13-CM-6-reframe-compose
Owns: planning/reports/REVIEW-1.6.16.md, planning/queue-hold/0200z1m-FIX-REVIEW-1.6.16-*.md
Must-not-touch: product code (review only); runner/release scripts; stable checkout/data
Output: 75efb61af

# Goal
Full code + security review of everything that landed for 1.6.16 since the 1.6.15 release (master 874d500b2). Same depth as REVIEW-1.6.15: re-verify every medium+ finding in source with file:line evidence; check RT audio safety, project-format additivity (optional fields + requires-features, migrations back up first), key vault untouched/dark, automation exposed-commands changes, patent checklist Aâ€“E (assists user-initiated only), licences (no GPL/AGPL), no brand names in UI.
Write fixes for medium/low findings as ONE task file in planning/queue-hold/0200z1m-FIX-REVIEW-1.6.16-ml.md (Id FIX-REVIEW-1.6.16-ml, Release 1.6.16, Depends REVIEW-1.6.16). Critical/high: fix in this task only if small and safe, otherwise also queue-hold and say so loudly in the report.
Report planning/reports/REVIEW-1.6.16.md, CODEX-LOG line, Status done.
