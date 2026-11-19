# R14-exchange: stem/project exchange package

Agent: claude-opus
Result: done
Journey status: no journey stage changed (format and engine only, no UI yet; the follow-up wires it in).

New `src/shared/exchange.ts` (pure format/validation) and `src/main/exchange.ts` (write/read). A package is a folder: plain = manifest.json + stems/ + midi/, which other DAWs can import as files. Protected = MMENC2 entries under opaque names + manifest.mmx, with no plaintext or names on disk. Size + SHA-256 are checked per entry, the write is atomic and never overwrites, and a protected source without a key is refused.
Tests: test/exchange.test.ts 7/7; typecheck clean; full npm test 6034 tests, 6024 pass, 0 fail, 10 skipped; build OK. Help page updated, offline help regenerated.
Commits: c9ef496f1 (cp1), plus the cp2 commit (help, report, follow-up).
Follow-up: planning/queue/4001gb-R14-exchange-ui.md (IPC, commands, import into song, shots, UI review).
Full report: planning/reports/R14-exchange.md.
Dirty paths on entry (not mine, not committed): planning/app/checks/ux-export-versions.mjs, many planning/app/shots/*.png and qa-ui/results.json, planning/design/UX-ORGANISATION-MAP.md, planning/reports/FLAKY-CANDIDATES.md, UI-FEATURE-INVENTORY.md, planning/roadmap/DEFERRED-FEATURES.md, and deleted queue/queue-hold files (runner promotions).
