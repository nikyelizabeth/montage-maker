# PREP-1.6.22
Agent: Claude
Result: done

## What
- `package.json` and `package-lock.json` bumped to 1.6.22.
- `docs/help/whats-new.md`: new "Release 1.6.22: Shared layers (first slice)" section from the feature commits (layers/blends, masks and garbage mattes, luma key, adjustment layers, PiP/split templates, shot match via C3). It states that depth, relight, noise reduction, rolling shutter, hyperlapse, chroma key, Capture, Documents and a GPU compositor are not in this release, and that keyframed masks on layers are not animated in preview.

## Gate
- QA-1.6.22 `Result: done`, 0 critical/high (typecheck, 6499 tests 0 fail, build, health:check OK, qa:ui pr 731 checks 0 fail).
- GPU compositor: not shipped as a production path (QA-1.6.22 notes; the notes say so).
- No live install/uninstall run; no static installer inspection beyond the version files.

## Checks run
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts test/offlineHelp.test.ts test/whatsNewI18n.test.ts`: tests 11, pass 11, fail 0.
- Full `npm test` / `npm run build` not re-run here (docs and version only; QA-1.6.22 ran both; release-auto runs both).

## Follow-ups
None. Next: the runner's R-release-1.6.22.
