# PREP-1.6.21
Agent: Claude
Result: done

## What
- `package.json` and `package-lock.json` bumped to 1.6.21.
- `docs/help/whats-new.md`: new "Release 1.6.21: Shared effects (first slice)" section from the feature reports (FX-SF2-curves/editor, FX-M2-panel, FX-film-look, FX-W1-store, FX-preset-browser). It says brand kit, particles, shared layers, capture, text letter motion and Lensfun are not in this release.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md` updated.

## Gate
- QA-1.6.21 was `Result: partial`: typecheck, npm test, build and qa:ui pr passed; `health:check` failed with 6 regressions.
- FIX-QA-1.6.21-health `Result: done`: its report shows `health:check` OK (11 cycles, 2 boundary violations, 52 high-complexity functions, all at or below baseline). QA was not re-run; I relied on the manager's 2026-11-21 gate note. REVIEW-1.6.21: 0 critical/high.
- Lensfun: no code or data in `src` (comments only, "deferred"); not shipped, no owner OK recorded.

## Checks run
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts test/offlineHelp.test.ts test/whatsNewI18n.test.ts`: tests 11, pass 11, fail 0.
- Full `npm test` and `npm run build` not run here (docs and version change only; release-auto runs both). Static installer inspection: none beyond the version files; no live install or uninstall was run.

## Follow-ups
None. Next: the runner's R-release-1.6.21.
