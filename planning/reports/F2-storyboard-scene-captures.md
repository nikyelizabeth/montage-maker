Task: F2-storyboard-scene-captures · Result: done

Commit 78e8f2a "Storyboard: mid-scene preview captures". Typecheck clean; full npm test 1211 tests, 1210 pass, 0 fail, 1 skipped; build ok. See planning/REPORT.md at the time of writing for details: single preview engine seeks briefly and restores the playhead (never while playing); data: URLs in memory only; in-app tiles and outline checks pass (planning/app/shots/f2-02-tiles.png, f2-03-outline.png); lock-drop and multi-scene edit scoping covered by unit test only.
