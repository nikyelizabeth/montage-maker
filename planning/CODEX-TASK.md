## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (UX-hover-scrub-previews-c)
Done: cp1 timeline hover frame, cp2 harness check ux-hover-scrub 4/4 + shots + help image, cp3 report
Next action: none (task done; report planning/reports/UX-hover-scrub-previews-c.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-hover-scrub-previews-c
Release: 1.6.11
Lane: A
Size: small
Depends: UX-hover-scrub-previews-b
Owns: src/renderer/src/components/TimelineView.tsx (clip hover only), src/renderer/src/hover, test/, docs/help, planning/app/checks/ux-hover-scrub.mjs, planning/reports/UX-hover-scrub-previews-b.md
Must-not-touch: native/, audio callback code

## Goal
Remainder of UX-hover-scrub-previews-b (cp1 done: duration passed to ConvertView, Storyboard x2, StoryboardOutline thumbs; commit 928e0722).

## Checkpoints
1. Timeline clips: pointer over a video clip shows the frame under the hover position (reuse `stripFor` at TimelineView.tsx ~4523, no new decoder); canvas clip drawing has no hover line today, so add the smallest hover overlay. Done when: typecheck + a small pure test for the x -> source-time mapping.
2. Write `planning/app/checks/ux-hover-scrub.mjs` (does not exist yet) and run via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-hover-scrub.mjs` (isolated MM_DATA, one video + one audio fixture): `.hover-scrub` background-position changes with pointer x, `.hover-scrub-bar` shown, ArrowRight on the play button steps, audio snippet only with setting on and never while transport plays. Screenshots Mirage + Light; copy one with `npm run help:shot`.
3. Update the report, Status done.

## Manager decisions (already made)
- Home recent cards and template pickers show PROJECT covers, not a single media file; there is no project filmstrip and `scrubStrip` needs file+duration. They keep their existing hover play (homeHoverController). Not scrubbed; building a project filmstrip would be a new render path (needs a design first, protected projects must never leave decrypted frames on disk). Not queued.
- Scrub follows Preferences > Hover previews; audio snippet is `ui.hoverSnippet` (default off), never while the transport plays.
