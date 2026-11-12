# UIREVIEW-UX-clip-alternates-b
Agent: Claude
Result: done
Verdict: FAIL (one high finding, fix task queued)

## Evidence
- Check: `planning/app/checks/ux-clip-alternates-badge.mjs` (new). Run via hw.ps1 after `npm run build` (the first runs used a stale build that predated HEAD 4fb19661). Final output: `PASS` x7, `{"pass":true,"n":7,"failed":0}`.
- Project: 3 video rows, first clip has 2 alternates (3 choices), 1366x768.
- Shots (planning/app/shots/): ux-clip-alternates-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, ux-clip-alternates-after-altnext-1366x768.png. I looked at mirage, light, hc and the after-Alt+] shot myself; studio, hardware, gray and pink were shot but not individually viewed (same canvas drawing code, only ink colour differs).
- Earlier Quick-mode shot (flat bars, 18 px rows) showed `[3▤] clip01.mp4` and a tiny edge at the right end.

## Difference table (what the feature should show vs what the app shows)
| element | expected (task/help) | app | severity |
|---|---|---|---|
| `[n▤]` mark in Advanced/filmstrip rows | visible on every clip with alternates | NOT visible. Thumbnails are drawn after the clip bars (`drawTimelineRowClipBars` at TimelineView.tsx:4051, `drawTimelineRowThumbs` at :4052), so they paint over the label/mark and the stacked edge. Only the flat Quick rows show the mark | high |
| stacked edge (up to 2 offset edges) | shows a stack at the clip's right side | In filmstrip rows it is covered; where visible it is two 2 px slivers at 70% alpha, collides with the selected clip's trim grip at the same x (mirage/hc shots), unreadable at 100% zoom | medium |
| rows shorter than 14 px (default Quick, S size) | badge needs rowH >= 14 and the mark rowH >= 18; at the default ~8 px rows nothing shows | no alternates signal at all at the default timeline size | medium |
| Light theme | edge/mark readable | readableInk used; edge sliver faint on the light-blue bar | low |
| High contrast | stronger than normal | same 2 px / 70% alpha sliver, no extra contrast | low |

## Usability table
| check | finding | severity |
|---|---|---|
| discoverable without selecting | the clip-level signal is lost when thumbnails are on (see above) | high (same defect) |
| commands in registry | timeline.altNext/altPrev/altPickFinal exist with Alt+] / Alt+[ (commands.ts:258-260), also Inspector buttons | ok |
| Alt+] while playing | PASS: with the transport playing, a real Alt+] key (CDP) switched the clip's active source (h1m0 -> h1m1, alts rotated) and the transport kept playing | ok |
| Music pieces | `cycleMusicAlternate` has no command or UI. Gap confirmed: no `music.*alt*` entry in src/shared/commands.ts. Not wired in this task (Owns excludes src/); in the fix task | medium |
| keyboard-only selection | Ctrl+A then Alt+] works; mouse click selection needs Advanced mode (Quick is non-editable) | low |
| default view | Quick/guided timeline is non-editable, so a user in Quick cannot cycle alternates from the timeline (inspector also unavailable) | low, noted |

## Not run
- Music Studio / Music Video timeline shots (no UI exists for music alternates).
- Full `npm test` (review task, no product code changed).

## Follow-ups
- Fix task: planning/queue/3554ec1a-FIX-UX-clip-alternates-badge-review.md (draws the badge above thumbnails, makes the edge readable, wires the music cycle command). A new review `3554ec1b-UIREVIEW-UX-clip-alternates-badge-fix.md` follows it (review-loop cap: this is the one fix round; leftovers go to queue-hold).
- Dirty files on entry (not mine, not committed): package-lock.json, planning/CODEX-TASK.md (promotion), planning/CURRENT-RULES.md, planning/design/UX-ORGANISATION-MAP.md, planning/roadmap/RELEASE-MAP.md, daw-e3b shots, deleted planning/queue files, Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.
- Deviation: added the harness script under planning/app/checks/ (not in Owns) because checkpoint 1/2 require it.
