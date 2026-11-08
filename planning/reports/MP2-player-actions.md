Task: MP2-player-actions · Result: done

Commit dcb50e8 "UI 1.6.2: MP2-player-actions Player editing actions". Full report: planning/REPORT.md at the time of writing.

- Player actions (docked and detached): add to project, assign to selected panel (3-scope chooser), mark In/Out, open in Split/Trim with range, capture frame, set thumbnail, add to Library, show in Library / Project Media, media properties. 11 new `player.*` commands.
- MP1 leftovers checked in-app and fixed: protected Library items did not open (asset.path is null; now src); marks bug found and fixed.
- Checks: typecheck clean; npm test 1640 tests, 0 fail; in-app mp2-run.mjs 56/56.
- Environment finding: exporting harness-made projects with an MP4 fails ("Option not found") with no player involved; export check used pictures only.
