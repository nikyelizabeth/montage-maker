# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-CA-podcast
Release: 1.8.3
Lane: A
Size: small
Depends: CA-podcast
Owns: planning/reports
Must-not-touch: native/, src/
Overlap-ok: yes

## Goal
Independent review of the Podcast interview dialog (Ctrl K > "Podcast interview"): src/renderer/src/components/podcast/PodcastDialog.tsx, shots planning/app/shots/ca-podcast-*.png, report planning/reports/CA-podcast.md. Follow planning/templates/UIREVIEW-TEMPLATE.md. No board exists: judge against docs/spec/ux-guidelines.md, the shared ui library and usability (discoverable, organised, consistent). Review-loop cap: at most one fix round; leftovers go to queue-hold.

## Checkpoints
1. Read every ca-podcast-* shot (all four themes) and the dialog source.
2. Write planning/reports/UIREVIEW-CA-podcast.md with a difference/usability table and verdict.
3. High/medium: queue ONE fix task CA-podcast1a-FIX-CA-podcast-review plus a re-review; otherwise Result: done.
