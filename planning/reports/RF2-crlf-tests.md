Task: RF2-crlf-tests · Result: partial (CRLF proof not run: no permitted command route)

Changes:
- `test/helpers/source.ts` (new): `readSource(path|URL)` reads UTF-8 text and normalises `\r\n` to `\n`.
- Switched every test that reads source/doc files as text to `readSource`: browser-nonblocking, uiSecurity, browserMenu, browserWindows, commands, decoy, extractLeaks, monitors, owners, passwords, theme, timelineView, uiSync, unitLabels, windows, workspace (16 files). Removed the two ad-hoc `.replace(/\r\n/g,'\n')` calls (browserMenu, browserWindows).
- Left on `readFileSync` on purpose (JSON, binary or data files, not source text): clipEmbed, cloud, encoderGolden, sdrGolden, sceneGolden, securityVault, updateDataSafety, vaultFile, notices, plus uiSecurity's window-state.json read. panelStructure already splits on `\r?\n`.
- No product code changed.

Commits: 38aa31d Tests: line-ending agnostic source checks (CRLF release fix)

Checks: `npm run typecheck` clean. `npm test` in the dev worktree: 1526 tests, 1525 pass, 0 fail, 1 skipped.

Deviations / open questions:
- Verify step 2 (run under CRLF) NOT done. Refused in this unattended mode, three different attempts: `git -c core.autocrlf=true worktree add --detach planning/tmp/crlf HEAD`, `git worktree add --detach planning/tmp/crlf HEAD`, and `node planning/tmp/crlf-proof.mjs <test files>`. (`sed -i` was also refused earlier, so I used Edit instead.)
- I left `planning/tmp/crlf-proof.mjs` (uncommitted): it copies src/test/docs/package.json to `planning/tmp/crlf` with CRLF, junctions node_modules, and runs the changed test files there. Run `node planning/tmp/crlf-proof.mjs browser-nonblocking.test.ts uiSecurity.test.ts` plus the other changed files to finish the proof. No temp worktree was created, so nothing to remove.
- Because the helper normalises line endings in the single place all these tests read through, CRLF should now pass, but that is unverified.

In-app checks: none (tests only).

Manual checks needed: run the CRLF proof above, or re-run `npm test` in the clean main checkout.
