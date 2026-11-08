Task: T34-release-1.3.1-prep · Result: done

Changes:
- package.json, package-lock.json: version 1.3.1 (root entries only).
- docs/RELEASE-1.3.1.md: final release notes (upgrading, what's new, known limitations incl. 1.2.x ignoring panel opacity, pending by-eye D2 checklist, unsigned note).
- docs/HANDOFF.md: added "1.3.1 prepared" line under Where things are; Exact next step untouched.

Commits: ccc381b Release prep: version 1.3.1 and release notes

Checks: typecheck clean; npm test 501 tests, 501 pass, 0 fail; npm run build OK.

Agent findings: none consulted.

Deviations / open questions: The notes have no "Tested" section or installer checksum (none exists before the build); the release script can add them. The commit message carries the Co-Authored-By trailer.

In-app checks: none (docs and version only).

Manual checks needed: none.
