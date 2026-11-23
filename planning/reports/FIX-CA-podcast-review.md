# FIX-CA-podcast-review

Agent: Claude
Release: 1.8.3
Result: done

## What / why
Fixes the two medium findings in `planning/reports/UIREVIEW-CA-podcast.md`. Touched module: `src/renderer/src/components/podcast/PodcastDialog.tsx` (shared ui only; `Popover` added to imports).

- **M1**: the Levels section keeps the compact "Podcast target: -16 LUFS, true peak at most -1 dBTP." line. The long platform note is behind a "?" `Popover` (`podcast-levels-help`).
- **M2**: "Add line at playhead" and "Apply chapters" moved into the Dialog's pinned footer next to Done (Done stays primary). Both are visible at 1280x800 with Speakers and Levels open.
- Harness `planning/app/checks/ca-podcast.mjs`: button helper now searches the whole dialog (footer included); new check "levels note behind ? and chapter actions visible without scrolling".

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/uiSecurity*.test.ts`: tests 23, pass 23, fail 0.
- `npm run build`: OK (harness uses the built app).
- `hw.ps1 check planning/app/checks/ca-podcast.mjs`: ALL PASS 14.

## Screenshots (Read)
`planning/app/shots/ca-podcast-{speakers,levels,chapters,mirage,light,gray,hc}.png` re-shot. Chapters shot: "?" next to the target line, footer shows Add line at playhead / Apply chapters (disabled after apply, nothing left to add) / Done.

| Review item | Result |
|---|---|
| M1 always-on levels paragraph | fixed |
| M2 chapter actions below the fold | fixed (pinned footer) |
| L1-L5 | not done (optional; Studio/Hardware/Pink themes not shot) |

## Follow-ups
Manager places the re-review `CA-podcast1b-UIREVIEW-CA-podcast-fix` (CURRENT-RULES: Owns forbids queue files; review-loop cap = one fix round). Lows L1-L5 may go to queue-hold.

Manager: delete: none
