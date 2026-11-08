Task: T34-15-profiles-build-step-15 (plan task 15 = P14, docs and threat model) · Result: done

Changes:
- `docs/SECURITY.md`: new "User profiles" section (covered / not covered; hidden profiles stated as detectable by an examiner; picker pipe limit; unsigned registry fields; DPAPI on removable drives; sharing documented as core code not wired to UI/IPC).
- `src/shared/helpTopics.ts`: new Help topic `profiles`; `protection` links to it.
- `test/help.test.ts`: topic count 16 → 17.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-profiles-plan.md` updated.

Commits: e6e1fe0 Profiles: plan task 15: docs and threat model (P14)

Checks: `npm run typecheck` clean; `test/help.test.ts` 6/6 pass. Full `npm test` / `npm run build` not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Open product call (from P13): sharing has no IPC/UI; docs say it is not available. Wire it in an extra task, or ship core-only.
- Menu paths in the Help text ("Settings → Profile… → Sign out… / Manage profiles…") come from HANDOFF, not confirmed in the running app.

In-app checks: none.

Manual checks needed: read the new Help topic "Profiles on one computer" in the Tutorial panel and confirm the menu paths.
