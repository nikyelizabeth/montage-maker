Task: T37-release-1.3.2-prep · Result: done

Changes:
- package.json, package-lock.json: version 1.3.2 (root fields).
- docs/RELEASE-1.3.2.md: final user-facing notes (the on-disk version, expanded with HDR details, was kept; it changed on disk during the run and the committed file is that version).
- docs/HANDOFF.md: "1.3.2 prepared; an automatic release follows." under Where things are; Exact next step now points to D3 (T14), then D9, D4–D8, D10–D12; HDR export and AI after Phase D.

Commits: ef84f54 Release prep: version 1.3.2 and release notes

Checks: tracked files clean at start. typecheck OK. npm test: 521 tests, 521 pass, 0 fail. npm run build OK.

Deviations / open questions: none.

In-app checks: none (version and notes only).

Manual checks needed: none for this task; by-eye HDR and narrow-panel checks happen in normal use after release.
