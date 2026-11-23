## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-mixer-layout-owner-pass)
Done: items 1-9 (broken-things pass), harness shots, report, UIREVIEW queued in queue-b
Next action: none (UIREVIEW-mixer-owner-pass runs in lane B)
Failing: none
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: FIX-mixer-layout-owner-pass
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: FIX-mixer-remove-group-return, FIX-mixer-tools-float-move-resize
Owns: src/renderer/src/components/music/Mixer.tsx and mixer strip/tool panel components + mixer.css; MasteringPanel.tsx (assistant block only); harness check + shots under planning/app/shots/mixer-owner-*
Must-not-touch: native/; audio engine; docs/automation/exposed-commands.json; stable data; other studios

## Why (owner, 2026-11-22 21:58, six photos of the real mixer at the owner's monitor)
Compare the current mixer against the approved concept planning/designs/concept/MixerV2.png (+ MixerV1.png). Keep its design intent and visual identity; usability placement improvements are allowed and must be documented in planning/design/DESIGN-DECISIONS.md.

The owner's photos are in planning/reports/owner-shots-20261122/mixer-*.jpg (Read them first; phone photos of the screen, slight glare).

## Problems seen in the owner's photos (fix all)
1. Strip row leaves a huge empty area on the right and the Master strip sits isolated at the far right edge. Strips should pack left-to-right with Master directly after the last strip (as in MixerV2), or strips widen sensibly; no dead half-screen.
2. Bottom "Tools" area (recorder, monitoring, meters, mastering, metronome, tuner, memory) is cramped and clipped: panels are cut off at the bottom and the right (e.g. Mastering panel cut, "Right trim" cut off, Main speaker setup cut), it needs scrolling in two directions, headings float centred far from their content, and there are empty grey placeholder boxes (next to "Controller mapping..." and beside the Master assistant). Lay the tools out so each panel is fully visible at 1920x1080 and usable at 1366x768 (grid/columns or collapsible sections), no empty placeholder boxes, headings aligned with their panels.
3. Master assistant shows "Style and one-click Create master stay unfinished â€” DSP and on-device assistant are not wired." with Warm/Balanced/Open/Create master buttons. Unfinished features must not be shown as clickable: hide this block (or show one honest disabled line) until it works.
4. Strip labels truncated: "WIDTH" shows as "WIDTI:"; GR/WIDTH/PHASE rows show dashes with no values while MixerV2 shows bars and the phase value. Show readable labels and real values (or a clear "â€”" with tooltip when there is no signal).
5. (Deferred to the Mixer V3 redesign: insert slot chips.) Only make sure empty insert rows are not confusing bare dashes: show a subtle empty-slot "+" affordance.
6. (Send redesign deferred to Mixer V3.) Only label the lone ring as Pan so it is not mistaken for a send.
7. dB readouts use a font where 0.0 reads like 8.8; use the app's numeric font so values are unambiguous.
8. Filter tabs: "FX returns" wraps onto two lines; keep tabs on one line (All, Tracks, Buses, FX returns, VCAs).
9. Check group/return strips show their output and are visually distinct (colour bar) as in MixerV2.

## Checks
Harness: open Music > Mix with 6 tracks + group + 2 returns; shots Mirage + Light + High contrast at 1920x1080 and 1366x768 (tools docked and undocked); Read every crop; side-by-side with MixerV2.png noted in the report. Shared ui components only; run test/ui/qaUi.test.ts, shortcutSnapshot, mixer tests; typecheck; full npm test once at the end. On-screen checks in the background or on desktop 2-4 only.
Then queue one re-review for lane B: planning/queue-b/1600t9b-UIREVIEW-mixer-owner-pass.md (Status: ready, Depends: FIX-mixer-layout-owner-pass, Model: opus) â€” this overrides Must-not-touch for that one file.

## Scope note (manager 22:05)
- This is the BROKEN-THINGS pass only (empty space, clipping, unfinished assistant, truncation, number font, tab wrap). The owner asked for a full premium mixer redesign (Mixer V3) which follows as its own mockup + build slices; do not restyle strips beyond what the items above need.

## Owner screenshots 22:08 (planning/reports/owner-shots-20261122/mixer-popout-*.png) — also fix in this pass
- Popped-out Mixer window: nested scroll areas (tools panel scrolls inside the window scroll); one scroll only, tools sized to content.
- Two different "Master" controls confuse: the song Master strip (+0.1 dB) and the montage MASTER section below (-16.0 dB). Label them clearly (e.g. "Song master" vs "Montage output / Video + song") and explain the relationship in one short line or a "?".
- "Narrow / wide ···" text overlaps its button; "FX returns" wraps; Views and Snapshots buttons misaligned in the header row.
- Metronome/Tuner sub-headings float centred away from their content; align with panels.
