Task: T28-record-release-1.3.0 · Result: done

Changes:
- docs/RELEASE-1.3.0.md: installer SHA-256 filled in under "Tested".
- docs/HANDOFF.md: "Where things are" gets the 1.3.0 release entry (tag, branch, backup path, installer, deferred D2 sign-off); "Exact next step" now points to 1.4 (HDR from planning/held/1.4, then D3 + D9; decisions spec).
- docs/CHECKLIST.md: added "1.3.0 released" line.

Commits: 4a64c6a Docs: 1.3.0 released; installer checksum; next steps for 1.4

Checks: docs only; typecheck/tests not run. `git status --short` was clean at start.

Deviations / open questions: none. The CHECKLIST line was placed at the end of the Phase D list, before "After Phase D".

In-app checks: none
Manual checks needed: none
