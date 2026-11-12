## STATE (updated 2026-11-11T19:10 by claude-opus)
Last commit: 7e0fb823 3514gb cp3 help images (cp4/cp5 report = this commit)
Done: cp1 (Resolve import untested: needs a person), cp2, cp3, cp4 (decision: not in Jobs after-export; proposed task), cp5 (npm test 0 fail, build ok, report)
Next action: none — task done; UI review 3514gb1 runs next. docs:map regen deferred to a clean tree (foreign dirty Main.cpp).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FEATURE-timeline-interchange-roundtrip-and-shots
Release: 1.6.11
Lane: A
Size: medium
Depends: FEATURE-timeline-interchange-otio-send-to
Owns: src/main/interchange/, src/renderer/src/components/SendTimelineDialog.tsx, src/renderer/src/store/timelineInterchange.ts, test/interchange.test.ts, planning/app/checks/ (one new check script), docs/help/video/timeline-for-other-editors.md, docs/help/video/images/, planning/reports
Must-not-touch: project format (read-only mapping), export defaults, the FFmpeg build, any baseline

# Goal
Finish the remainder of FEATURE-timeline-interchange-otio-send-to (parent commits 9a682ef5, 3878733d, 2f01b025 + the cp4 docs commit): prove the exported files open in a real editor on this PC, add the real harness screenshots the help page needs, and decide the encoder ("Send video to HandBrake / Media Encoder") path. Install nothing.

# Manager decisions (already made by the parent, keep them)
- Formats: OTIO (Clip.2/Track.1/Stack.1 JSON), FCP 7 XML (xmeml v5, not FCPX), CMX 3600 EDL (panel 1 + first two sound tracks). Format chosen by the save dialog's extension.
- Protected projects / Private window / app encryption: both commands refused (same gate as MIDI export, `activeAudioProtectionDomain()` + renderer `protectedBy`). Protected Library items (`mmlib:`) are left out as gaps and never named.
- Send to: editors only (Resolve â†’ OTIO, Premiere â†’ FCP 7 XML); exe paths never leave main; started with no arguments; the harness (test hooks on) never starts programs or opens Explorer. Media Encoder / HandBrake are detected but not offered.
- AAF and Pro Tools Scripting SDK: evaluation only (docs/legal/AAF-PROTOOLS-EVALUATION.md), owner/licence rows in DEFERRED-FEATURES.md. Do not start them here.

# Checkpoints
1. Round-trip in DaVinci Resolve (installed: C:\Program Files\Blackmagic Design\DaVinci Resolve). Export a fixture project (copy planning/spikes/tm fixtures to %TEMP% first, isolated MM_DATA) as .otio, .xml and .edl via the harness (MM_TEST_SAVE_TIMELINE). Import each in Resolve (File â€º Import â€º Timeline). If GUI driving is not possible from an agent session, use Resolve's own scripting only if it works with the installed (free) edition; otherwise record "untested: needs a person" for that step. Done when the report has, per format, a screenshot of the imported timeline or an honest untested line, and every mismatch found is fixed in the writer with a test.
2. Harness check `planning/app/checks/timeline-interchange.mjs`: File â€º Export menu shows both rows; Export timeline writes the file (MM_TEST_SAVE_TIMELINE) and the result dialog lists the not-translated items; Send timeline dialog lists Resolve (or the "none found" text). Done when the check passes via planning/hw.ps1 and shots exist for mirage/light/hc at 1366x768 and 1440x900.
3. Copy the result-dialog and Send-to shots into docs/help/video/images/ with `npm run help:shot` and reference them in the help page. Done when the page links resolve.
4. Encoders: decide whether "Send video to HandBrake / Adobe Media Encoder" (after an export job finishes, open the finished file in that app) fits the existing Jobs "after export" actions; if yes implement it there (detection already in sendTo.ts), if no record why. CineForm/image-sequence intermediates: only if the 3514e matrix follow-ups have landed; otherwise list as not done.
5. Full npm test + build before the last commit; report planning/reports/FEATURE-timeline-interchange-roundtrip-and-shots.md; then the UI review 3514gb1 runs.

Commit rule: one commit per checkpoint, subject ends with `(Claude)`; update CODEX-TASK STATE before each commit.
