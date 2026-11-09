# UX-AUDIT-organisation-map-and-usability
Agent: claude-opus
Result: done

Journey status: unchanged. This was an audit, with no visible product change; qa:ui pr shows 0 fails.

## Deliverables
- **Organisation table and map.**
  - `src/shared/commandOrganisation.ts`: typed data next to the registry.
  - `npm run ui:inventory` adds the organisation columns and generates `planning/design/UX-ORGANISATION-MAP.md` (per-studio tables plus cross-checks).
- **Real-screen pass.**
  - Script: `planning/app/checks/ux-audit-shots.mjs`, at 1366×768 and 1920×1080, dark theme.
  - 44 screenshots, all opened and checked, plus DOM facts.
- **Findings.** `planning/reports/ux/UX-AUDIT-2026-11.md`: 25 ranked findings and 15 Flexible task stubs. The top items:
  - The Ctrl K key doesn't match the UI.
  - The Music Video bar overflows at 1366 px.
  - Duplicate Export controls, transports and edit toolbars.
  - Music has no visible Add audio.
  - Commands are offered in the wrong studio.
  - Undo/Redo sit on the wrong bars.
- **Owner proposals.** `planning/design/OWNER-PROPOSALS.md`, OP-1 to OP-3.

## Checks
- **Typecheck:** clean.
- **uiReachability + inspector:** 23/23.
- **Build:** ok.
- **qa:ui pr:** `730 | pass 725 | fail 0 | untested 5 | blocking 0`.
- **npm test:** `3021 tests, pass 3019, fail 1, skipped 1`. The one failure is the pre-existing native mtime guard, `polySynthNative.test.ts` "native test binary is stale". It is unrelated; no native code was touched.

Full report: `planning/reports/UX-AUDIT-organisation-map-and-usability.md`.
