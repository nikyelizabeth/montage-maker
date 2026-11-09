# Creator journeys

Progress means complete smooth creator workflows: no crashes/data loss/workarounds/confusing UI. Feature matrices preserve scope but do not measure success. Each stage below has a current availability audit and a separate runtime evidence state. Available is not passed; partial is not a workaround-free success. No full journey stage counts are invented by this documentation task.

Fixtures: use the original synthetic benchmark manifest plus a reviewed licence-free/owner-created realistic voice/instrument/camera/RAW pack with hashes/licences. Synthetic tones/text alone cannot prove real creative quality. Keep reference apps/assets separate and comparisons internal. Protected runs use isolated TEMP profiles and encrypted artifacts; no real user data, account creation, installs or public upload.

Every stage harness must: assert its exact inputs/outputs; save; close gracefully; reopen in a fresh isolated app; compare canonical content hashes (stable ids,media refs,parameters,recipes,metadata and appropriate payloads, excluding intentional timestamps/view state). Verify source byte hashes unchanged and actual output hashes/metrics. Reopen all touched workspaces. Run failed-save/lock/cancel/kill cases where relevant, verifying no lost data and no protected plaintext artifacts. Exact project-file byte equality is not demanded for legitimate package timestamp differences.

Record per stage: possible/availability and planned milestone; pass/fail/not-run; elapsed/action time, crashes,data loss,workarounds with reason, UX violations, budget metrics, exact app/hardware/fixture versions and logs/screenshots. A missing future stage says not yet available (release X). A missing metric is unknown, not zero.

Release gate: all currently possible stages run with real save/close/reopen. Any previously passing stage regressing blocks release; each newly possible stage must pass. Gaps against reference apps are tracked separately under REAL-WORLD.md ratchet. A source audit or individual recording/protection assertion does not establish whole-stage completion.

Runner (WJ-2/WJ-3): `npm run journeys` (add `-- --protected` for the PIN-locked variant of the J1 song journey) launches the real app on this PC through `planning/hw.ps1`, runs every currently possible stage, and writes `docs/journeys/results/<version>.json` and `.md` plus the J1 row of the Journeys table in [HEALTH](../HEALTH.md). It exits 1 when any possible stage fails, and prints `REGRESSION` (exit 1) when a stage that passed in the previously recorded run is now failing or not run. QA-* and release-prep tasks run it as a blocker (WJ-3). Stages implemented: J1 stages 1-3, 4 and 8 (`planning/app/checks/daw-d18-journey.mjs`, `j1-stage4-footage.mjs`); all other stages are recorded "not yet available". New stage = add its harness to `scripts/journeys.mjs`. `-- --skip-run` re-renders the report from the last harness result files without launching the app.

Reporting: HEALTH/report starts with per-journey passing / possible / total counts backed by harness runs. Until measured report unknown. Every PLAN names served journey stage or why none, prioritizing measured task/workaround gaps. Studio9/10 claims require both smooth journeys and current benchmarks.

- [J1 Musician](J1-musician.md)
- [J2 YouTuber / streamer](J2-youtuber-streamer.md)
- [J3 Podcaster](J3-podcaster.md)
- [J4 Filmmaker](J4-filmmaker.md)
- [J5 Photographer / designer](J5-photographer-designer.md)
- [J6 Writer / screenwriter](J6-writer-screenwriter.md)
- [J7 Educator](J7-educator.md)
