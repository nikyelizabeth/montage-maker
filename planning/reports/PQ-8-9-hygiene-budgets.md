# PQ-8-9-hygiene-budgets (EN-10 step)
Agent: Claude
Result: partial

Done this session (commit 0fd98dd): EN-10 `scripts/sbom.mjs` (`npm run sbom`: CycloneDX 1.5 from package-lock.json, JUCE as a native component, `--check` licence gate), `test/sbom.test.ts`, `docs/policies/dependencies.md`, link from docs/DEPENDENCIES.md.
Evidence: `node --import ./test/ts-hooks.mjs --test test/sbom.test.ts` 2 pass / 0 fail; `npm run sbom -- --check` -> "npm components: 441 (production 71) OK: no unreviewed copyleft/unknown production licences"; `npm run typecheck` clean.
Finding: parse-cache-control@1.0.1 has no `license` in the lock; its package.json declares BSD (legacy array), recorded as a reviewed override in sbom.mjs.
Not done: PQ-9 cp3 unmeasured metrics (cold start needs admin, VRAM, fixture open, preview fps, cache, installer, PL-2 simple-project process test, idle CPU re-measure). Full npm test/build not run (not the last commit of the task).
Session 3 (Agent: Claude, Result: partial): no code changes. Verified state: PQ-8 (c317500), PQ-9 cp1/cp2 (ed46ffb, b0447b0, faded44), EN-10 (0fd98dd) committed; budgets.json marks every unmeasured metric with a reason. Remaining need new instrumentation or hardware: VRAM sampling, fixture open time, preview fps, post-export cache total, installer size (needs dist build), PL-2 photo-crop/video-trim process test, cold start (admin). Full npm test/build not run this session.
Follow-ups: write docs/sbom at release prep; AI model hash rows when models ship.
