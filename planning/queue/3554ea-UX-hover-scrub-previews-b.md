# Task

Status: queued
Model: sonnet
Id: UX-hover-scrub-previews-b
Release: 1.6.11
Lane: A
Size: small
Depends: UX-hover-scrub-previews
Owns: src/renderer/src/components (HubRecentCard.tsx, template pickers, Storyboard*.tsx, ConvertView.tsx, TimelineView.tsx hover only), src/renderer/src/hover, test/, docs/help, planning/app/checks/ux-hover-scrub.mjs, planning/reports/UX-hover-scrub-previews.md
Must-not-touch: native/, audio callback code

## Goal
Remainder of UX-hover-scrub-previews (parent shipped the shared logic and the media pool + Library cards).

## Checkpoints
1. Pass `duration` to the other `<Thumb preview>` users (ConvertView 721, Storyboard 189/364, StoryboardOutline 183) so they scrub too.
2. Home recent cards (HubRecentCard.tsx, homeHoverController) and template pickers: scrub with the same `scrubFrame` / `scrubStrip`; timeline clips: pointer over a clip shows the hover line frame (reuse stripFor, no new decoder).
3. In-app harness check via `planning/hw.ps1 check planning/app/checks/ux-hover-scrub.mjs` (isolated MM_DATA, one video fixture, one audio fixture): pointer moves over a media card show `.hover-scrub` with changing background-position and `.hover-scrub-bar`; ArrowRight on the focused ▶ button steps; Audio hover snippet on plays, never while transport playing. One screenshot in Mirage + one in Light. Copy one to docs/help with `npm run help:shot`.
4. Report planning/reports/UX-hover-scrub-previews.md updated, Status done.

## Manager decisions (already made by the parent)
- Scrub follows the existing Preferences → Hover previews setting; moving the pointer replaces rest-to-play (▶ still plays). No new shared pattern.
- Audio snippet is a separate setting `ui.hoverSnippet` (default off); the snippet's own ▶ button works regardless of the setting but never while the transport plays (`onTransportState.playing`, which also covers recording).
