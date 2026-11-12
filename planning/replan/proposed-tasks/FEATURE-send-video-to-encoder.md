# Proposed task: Send finished video to an encoder (HandBrake / Adobe Media Encoder)

Status: proposed (manager places it)
Model: sonnet
Lane: A
Size: medium
Depends: FEATURE-timeline-interchange-roundtrip-and-shots
Owns: src/main/interchange/sendTo.ts, src/main/interchange/ipc.ts, src/renderer/src/components/RenderDialog.tsx (finished-output row only), test/interchange.test.ts, docs/help/video/timeline-for-other-editors.md
Must-not-touch: export defaults, the FFmpeg build, project format, output staging/encryption code

## Why (from 3514gb cp4)
The existing "After export" choice only keeps/closes the project. Opening a finished file in another program is a new finished-output action next to "Show in folder", and it hands a path to a third-party program, so it needs its own safety rule.

## Manager decisions already made
- Offered only for plain outputs: never for protected domains (staged/encrypted outputs), a Private window, or while app encryption is on.
- Program paths never leave main; the renderer sends the job id + output index, main resolves the path from the job record (never a path from the renderer).
- Harness (test hooks) never starts programs.
- senior-engineer review of the written design before implementing (new IPC surface handing paths to other programs).

## Checkpoints
1. Design note + senior-engineer review. Done when the review verdict is in the report.
2. IPC `interchange:sendVideo(jobId, index, appId)` + tests (refused for protected/encrypted outputs). Done when the test file passes.
3. "Open in HandBrake / Media Encoder" on finished rows when detected. Done when a harness check shows the row and no program starts under test hooks.
4. Help page section + shot.
