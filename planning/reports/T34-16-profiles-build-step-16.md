Task: T34-16-profiles-build-step-16 · Result: done

Changes:
- `src/main/migration.ts`: security-review blocker fixed. An unreadable `migration.json` next to a live `profiles.bin` no longer rolls back; the state is rewritten as `done`, and `pendingMigrationSync` no longer forces legacy mode in that case.
- `test/migration.test.ts`: old unreadable-state test moved to a pre-registry crash point; new test for the live-registry case.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/SECURITY.md`, `docs/spec/2026-11-02-profiles-plan.md` (sharing ships core-only; section 14 amended).

Commits: 9c6edc6 Profiles: plan task 16: final verification and reviews (P15)

Checks: typecheck clean. Full `npm test` 958/958 and `npm run build` ok (before the fix). After: typecheck clean, `test/migration.test.ts` 29/29. Full suite not re-run after the one-file fix.

Agent findings: qa-engineer, no code blockers (tests suggested for admin-cannot-decrypt, legacy-start-writes-nothing, beginLinger). senior-engineer, one blocker (migration rollback, fixed); deferred risks are in HANDOFF Unresolved.

Deviations / open questions: owner call open: wire sharing or ship core-only. Next: AI assistant roadmap item.

In-app checks: legacy start loads normally, pass, `planning/app/shots/t34-16-dismiss.png`; Profile dialog shows only "Set up profiles…", pass, `planning/app/shots/t34-16-profile-dialog.png`. Not run: picker, hidden sign-in, Manager, sign-out, sharing.

Manual checks needed: hidden profile sign-in/sign-out traces; Sign out with Keep then return; process cap; Manager operations; picker handoff; migration set-up/rollback; packaged build stray process; update-blocked message.
