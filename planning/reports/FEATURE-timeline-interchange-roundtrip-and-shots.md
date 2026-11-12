# Report — FEATURE-timeline-interchange-roundtrip-and-shots (queue 3514gb)

Agent: claude-opus
Result: done (cp1 Resolve import step: untested, needs a person; cp4: decided "not in the Jobs after-export actions", recorded below)

Journey status: "hand the cut to another editor" (Video Studio, File › Export) now runs end to end in the real app: menu → save .otio/.xml/.edl → result dialog; Send to → Resolve listed → file saved. Opening the files inside Resolve itself is still unverified. No existing journey changed.

Touched modules: `src/main/interchange/` (model, fcpxml, index), `test/interchange.test.ts`, `planning/app/checks/timeline-interchange.mjs`, `docs/help/video/` (page + images). Project format untouched (read-only mapping); no export defaults, FFmpeg or baselines touched.

## Commits
- f7622ac4 cp1: round-trip findings fixed in the writers + tests
- 0014dce2 cp2: harness check + 24 shots
- 7e0fb823 cp3: help page images
- cp4/cp5: report, STATE, log (this commit; sha in git log)

## cp1 — round trip
Files exported from the real app (isolated data, temp copy of the tm fixtures, two-panel split screen: clip01.mp4 + photo01.png, 4 s, 30 fps) via MM_TEST_SAVE_TIMELINE, then read back:

| Format | Written | Structure checked | Imported in Resolve |
|---|---|---|---|
| .otio | yes (3585 bytes) | Timeline.1, 2 video tracks (Panel 2 bottom, Panel 1 top), file:/// URLs, available_range for the video | untested: needs a person |
| .xml (FCP 7) | yes (1930 bytes) | xmeml v5, 2 clipitems, pathurl file://localhost/C:/…, no audio stream for a soundless file | untested: needs a person |
| .edl | yes (246 bytes) | TITLE, FCM NON-DROP, event 001 panel 1, FROM CLIP NAME / SOURCE FILE | untested: needs a person |

Why untested: no GUI driving is available in an unattended agent session, and Resolve's external scripting API is (per Blackmagic's README, not verified here) only enabled in DaVinci Resolve Studio; the install here is the free "DaVinci Resolve". Install nothing — so the import step needs a person: File › Import › Timeline… for each file in the folder the check prints (`scratch`).

Mismatches found by reading the real files and fixed in the writer, each with a test:
1. Timeline name was `Interchange.montage` (the renderer strips one extension from `Interchange.montage.json`). `defaultTimelineName` now drops a trailing `.montage` (title in OTIO/XML/EDL and the save-dialog default file name). Test: `save dialog: … names are made safe`.
2. FCP XML declared `<audio><channelcount>2</channelcount></audio>` for a video file the project marks `hasAudio: false`; Premiere/Resolve would link an empty channel pair. The model now carries `fileHasSound` and the file descriptor declares audio only when the file has sound. Test: `fcp xml: a video file without sound declares no audio stream`.

## cp2 — harness check
`planning/app/checks/timeline-interchange.mjs` via `planning/hw.ps1 check … 1366x768` and `… 1440x900`: every row PASS, `"pass":true`, 12 shots each (real output quoted in the session; first run failed only on the check's own wrong expectations — 0 sound tracks is correct for hasAudio:false media — and on the two writer issues above).
Asserts: File › Export submenu = ["Timeline for other editors…","Send timeline to…"]; each format: result dialog "Saved Interchange.<ext> (2 video tracks, 0 sound tracks)" + "Split-screen layout…" listed (EDL also lists "Only panel 1 is in an EDL"), file written with the expected structure; Send dialog lists "DaVinci Resolve"; picking it saves the file and the result names "File › Import › Timeline…"; no program started (test hooks).
Shots (planning/app/shots/): `timeline-interchange-{menu,result,send,send-result}-{mirage,light,hc}-{1366x768,1440x900}.png`. Read: menu-mirage-1366, result-light-1440, send-hc-1366 — content correct, readable in each theme. Note for the UI review: in the menu shot the first File row ("Home") shows its tooltip because the menu focuses it on open.

## cp3 — help
`npm run help:shot` copied 4 mirage 1366 shots to docs/help/video/images/timeline-interchange-{menu,result,send,send-result}.png; the page links them (all 4 files exist; no link-check script in the repo, checked by Glob).

## cp4 — encoders (decision)
"Send video to HandBrake / Adobe Media Encoder" is **not** added to the existing Jobs "after export" actions:
- The existing After export choice is keep/close/ask (closes the project); it does not launch anything. Finished-output actions are the "Show in folder" button in RenderDialog / Jobs, outside this task's Owns.
- It would hand an output path to a third-party program. Outputs of protected domains are staged/encrypted; the safe rule (never offer it for protected outputs, Private window or app encryption) needs its own design + security review, not an add-on here.
- Detection already exists in sendTo.ts (encoders hidden), so nothing user-visible does nothing.
Proposed as a separate build task: planning/replan/proposed-tasks/FEATURE-send-video-to-encoder.md (manager places it).
CineForm / image-sequence intermediates: not done — no 3514e matrix follow-up has landed (git log has no CineForm/image-sequence commit).

## cp5 — tests and build (real output)
- `node --import ./test/ts-hooks.mjs --test test/interchange.test.ts` → tests 12, pass 12, fail 0.
- `npm run typecheck` → clean.
- Full `npm test` → `ℹ tests 3887 · pass 3884 · fail 0 · cancelled 0 · skipped 3`.
- `npm run build` → built (main 2,919.69 kB, preload 48.40 kB, renderer 3,797.47 kB; only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings).
- `npm run docs:map:check` → "docs/MAP.md is stale". Not committed: the digest hashes working-tree contents and the tree holds someone else's uncommitted `native/audio-service/src/Main.cpp`; the regenerated map also showed test-file counts 619→617 that predate this task. I restored MAP.md to HEAD. The runner/next clean-tree commit should run `npm run docs:map`.

## Not done / follow-ups
- Resolve (and Premiere — not installed) import of the three files: needs a person.
- Encoder hand-off: proposed task (above). CineForm / image-sequence: waits for 3514e follow-ups.
- UI review 3514gb1 is queued (planning/queue/3514gb1-UIREVIEW-FEATURE-timeline-interchange.md).
- Dirty paths on entry (not committed by me): native/audio-service/src/Main.cpp and many planning/ files (app shots, checks, MANAGER-DECISIONS, ADR, CODEX-TASK-C, etc.).
