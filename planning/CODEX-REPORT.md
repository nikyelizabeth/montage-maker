# FEATURE-timeline-interchange-roundtrip-and-shots (3514gb)

Agent: claude-opus
Result: done

Journey status: "hand the cut to another editor" runs end to end in the real app (menu → .otio/.xml/.edl → result dialog; Send to → Resolve). Import inside Resolve: untested, needs a person. No existing journey changed.

- cp1: exported all three formats from the real app; two writer mismatches fixed with tests (timeline name kept ".montage"; FCP XML declared audio for soundless files). Resolve import untested (free edition, no GUI driving).
- cp2: harness check planning/app/checks/timeline-interchange.mjs passes at 1366x768 and 1440x900; 24 shots (mirage/light/hc).
- cp3: 4 help images linked in docs/help/video/timeline-for-other-editors.md.
- cp4: encoder hand-off not added to Jobs after-export (different kind of action, outside Owns, needs a protected-output rule); proposed task planning/replan/proposed-tasks/FEATURE-send-video-to-encoder.md. CineForm/image-sequence: waits for 3514e follow-ups.
- cp5: full npm test 3887 tests, 3884 pass, 0 fail, 3 skipped; typecheck clean; build ok. docs:map:check stale but NOT committed (working tree has a foreign uncommitted Main.cpp that the digest would bake in) — regenerate on a clean tree.

Full report: planning/reports/FEATURE-timeline-interchange-roundtrip-and-shots.md. Next: UI review 3514gb1.
