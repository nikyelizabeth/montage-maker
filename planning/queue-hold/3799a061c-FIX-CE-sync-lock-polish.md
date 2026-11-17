# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-CE-sync-lock-polish
Release: 1.6.18
Lane: A
Size: small
Depends: UIREVIEW-CE-sync-lock-fix
Owns: src/renderer/src/components/TimelineView.tsx (locked-lane clip drawing and lane-lock refusal text only), docs/help/video/lane-lock-sync-lock.md (if wording changes), planning/app/checks/lane-lock-headers.mjs, planning/reports/FIX-CE-sync-lock-polish.md
Must-not-touch: native/, src/main/, laneLock.ts semantics, project format, command ids, planning/reports/fidelity/SIGNOFF.md, any baseline
Tests: npm run typecheck; test/laneLock.test.ts, test/timelineViewPointerDownHelpers.test.ts; harness lane-lock-headers.mjs
Patent: none known

# Goal
Low-severity polish after the last allowed review round (planning/reports/UIREVIEW-CE-sync-lock-fix.md, L1–L3). Held under the review-loop cap; the manager re-queues it. No new UIREVIEW after this task.

## Checkpoints
1. **L1** — Clips on a locked video lane read as locked: the dim + accent hatch must also cover the clip thumbnails (draw it after the thumbnails, or dim the thumbnails), same as the Music row. Done when: the Mirage/Light/HC header shots show visibly dimmed/hatched Main clips while Music clips stay normal.
2. **L2** — The refusal names the lane as the header does (e.g. "Main is locked. Unlock it first.") or the header shows the panel number; pick the one that needs no model change. Done when: refusal shot text matches the header name.
3. **L3** — Harness adds a keyboard-focus shot of the lock chip (Tab to it, visible focus ring) and one 150 % scale header shot. Done when: both shots Read and listed in the report.
4. typecheck + the listed tests, harness re-run, shots Read, UI self-review table in the report; commit `(<Agent>)`.

## Manager decisions (already made by the reviewer)
- Titles/Captions/Overlays keep no lock chips (documented decision in FIX-CE-sync-lock-review).
- No change to lock semantics or command ids.
