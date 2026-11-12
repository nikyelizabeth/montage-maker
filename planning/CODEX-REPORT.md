# FIX-UIREVIEW-FEATURE-timeline-interchange (3514gb1a)

Agent: claude-opus
Result: done

Journey status: "hand the cut to another editor" passes end to end in the harness (export .otio/.xml/.edl, Send to Resolve) at 1366x768 and 1440x900; nothing regressed.

- Fixed review items 1, 2, 3, 5, 6: result dialog now says "Import it in your editor (DaVinci Resolve: File › Import › Timeline…; Premiere Pro: File › Import…)"; Send rows show "OTIO file · starts DaVinci Resolve"; focus starts on the first editor row; "none found" text names File › Export › Timeline for other editors…; help uses "›" and the re-copied shots. Item 4 accepted, item 7 out of Owns.
- New observation (outside Owns): the shared focus tooltip shows the row's hover title on open and overlaps Cancel; recorded for the tooltip owner.
- Tests: typecheck clean; interchange.test.ts 12/12; harness 21/21 PASS at both sizes; build OK; full npm test 3887 tests, 3884 pass, 0 fail.

Full report: planning/reports/FIX-UIREVIEW-FEATURE-timeline-interchange.md.
