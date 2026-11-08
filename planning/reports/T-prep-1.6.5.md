Task: T-prep-1.6.5 · Result: done

Changes:
- `package.json`, `package-lock.json`: version 1.6.4 -> 1.6.5 (both root entries).
- `docs/RELEASE-1.6.5.md` (new): release notes in the 1.6.4 style: Music Studio preview, engine groundwork, JUCE notice, Known limitations, pre-commercial licence prerequisites from ADR section 9.
- `docs/HANDOFF.md`: added "1.6.5 prepared; an automatic release follows. Notes: [RELEASE-1.6.5.md]" above the 1.6.4 line.

Commits: fe8c8e1 "Release prep: version 1.6.5 and release notes"

Checks:
- `npm run typecheck`: clean.
- `npm test` (full, once before the commit): 2034 tests, 2033 pass, 0 fail, 1 skipped.
- `npm run build`: OK.

Agent findings: none consulted.

Deviations / open questions:
- Start state not clean: `M src/renderer/src/styles.css` (6 lines, not mine) and untracked `.vscode/`. Left out of the commit; the build includes the styles.css change.
- `FLAGS.musicStudio` is ON in code (`src/shared/startup.ts:80`); HANDOFF roadmap text and the ADR still say "off".
- ADR task path `planning/queue/3210-DAW-B0-engine-adr.md` is missing; used `docs/spec/2026-11-04-daw-engine-adr.md`.
- Not verified: project-format change or migration in the 1.6.5 DAW commits; "Upgrading" section copied from 1.6.4.
- Not rechecked: ARCH-3 parity gate FAIL `look.contrastSharpen` from the SA3 report.
- HANDOFF "Exact next step" unchanged.

In-app checks: none (no UI change).

Manual checks needed:
- Decide the styles.css uncommitted change before the automatic release.
- Confirm Music Studio should be on in the 1.6.5 user build.
- Confirm no project-format change or migration in 1.6.5.
- Resolve the contrastSharpen parity question if still open.
