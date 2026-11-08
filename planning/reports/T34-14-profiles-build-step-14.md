Task: T34-14-profiles-build-step-14 · Result: partial

Changes:
- docs/HANDOFF.md, docs/CHECKLIST.md, docs/spec/2026-11-02-profiles-plan.md: P13 verification notes. No source changes.

Commits: 60c77ca Profiles: plan task 14: stage P3 verification (partial)

Checks: typecheck clean; npm test 958/958 pass; npm run build ok.

Agent findings: none consulted.

Deviations / open questions:
- In-app hidden-profile and share/revoke checks NOT run: sharing has no IPC/UI/key-file wiring (nothing calls SharedArea); hidden profiles need the picker with a throwaway registry root and two real processes, not drivable unattended. Unit-tested only.
- Planner decision needed: add a sharing-wiring task before P14/P15, or ship sharing as core-only and document it.

In-app checks: legacy start on fresh isolated data, pass, by eye: planning/app/shots/t34-14-dismiss.png

Manual checks needed: hidden-profile create/sign-in via the real picker; sharing between two profiles once wired.
