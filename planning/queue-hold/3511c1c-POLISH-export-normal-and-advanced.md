# Visual polish v5 note: Export window Normal/Advanced (from UIREVIEW-FIX-UX-export-normal-and-advanced-review)

Status: hold
Model: opus
Agents: claude-opus
Id: POLISH-export-normal-and-advanced-v5
Release: 1.6.10
Lane: A
Size: small
Depends: none
Owns: src/renderer/src/components/ExportSetup.tsx, ExportNormal.tsx, ExportChecks.tsx, music/RenderMixDialog.tsx, src/renderer/src/styles.css (export-window rules only), planning/app/checks/ux-export-normal-advanced.mjs
Must-not-touch: ExportRequest / RenderRequest wire format, presets, defaults, encryption/protected media paths
Source review: planning/reports/UIREVIEW-FIX-UX-export-normal-and-advanced-review.md (verdict PASS; review-loop cap, so no fix task)

## Low items (no medium/high remain)
1. **Close X in the header row.** Move the small X from the top-right corner into the header row right of "?" (board).
   Done when: harness asserts the X's vertical centre is within 4 px of the switch's vertical centre in all 3 windows.
2. **Music window empty space.** Music Normal has ~250 px empty body below the summary (fixed 640 px height). Lower the Music fixed height to fit Normal's content (keep it identical between views so the switch does not move).
   Done when: Music Normal 1366 and 1920 shots show < 60 px empty body; switch window position Normal = Advanced still asserted.
3. **Before you export box (Normal).** Board shows the checks in a bordered box; app shows heading + text only. Use the shared panel/box token.
   Done when: shot shows the box in all 7 themes.
4. **Save to shows the file name.** Board: full path incl. file name; app: folder only. Show the resolved file name if known (honest; no fake name).
5. **Advanced Format and encoder layout** (3×2 selects on board vs radio list + Quality select): optional; keep the radio list if the descriptions are judged more useful (Flexible tier, record in DESIGN-DECISIONS.md).
6. **Music Advanced technical summary** ("Show technical summary" like Video).
7. **Music estimate chip label at 1366** shows only "~1 s"; keep a short "Est." prefix if it fits.
8. Keyboard walk of both views (Tab order: switch, ?, X, cards, fields, footer) in the harness.

## Manager decisions already made
- Footer keeps Cancel + Export, no "Add to queue"; titles "Export video" / "Mix as audio file"; Music Advanced one pane with headed groups (3511c).
- Fixed window height per window keeps the header still (3511c1a); Quick choice removed from Advanced.
- Music primary label stays "Choose file and render…"; Music has no size/time estimate until an audio estimate service exists (not faked).
