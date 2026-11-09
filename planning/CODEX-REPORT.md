# ARCH-ui-layering-and-ownership
Agent: claude-opus
Result: done

Journey status: no journey stage touched. Only docs, lint and tests changed; product source diff is empty.

- docs/ARCHITECTURE-UI.md (layers + import rules + where code goes + board→component mapping), docs/design-system/PATTERNS.md (design language, shared patterns, specialisation rules, component owner/contract/tests, 7 gaps "proposed — needs G1"), planning/OWNERSHIP.md (folders → roles).
- lint:boundaries renderer layer rules with a shrink-only ratchet (scripts/ui-layers-allowlist.json). Baseline **423 hits in 88 file/rule entries** (416 view→IPC in 82 views, 3 model→view, 4 ui→outside).
- Tests: architectureScaffolding 6/6; npm test 3013 tests, 3012 pass, 0 fail, 1 skipped; typecheck and build ok.
- qa:ui pr: 730 checks, 584 pass, 141 fail, 5 untested. The failures are pre-existing baseline drift; this task changed no renderer source. I could not prove a row-by-row match with the earlier run (585/140/5).
- Commits: 598248f8, da7787e1, plus the report commit.

Full report: planning/reports/ARCH-ui-layering-and-ownership.md
