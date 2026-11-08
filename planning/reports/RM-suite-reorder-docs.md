Task: RM-suite-reorder-docs
Result: done
Changes: copied owner decision unchanged; added current suite-first maps to ROADMAP and DAW traceability with historical maps retained and labelled superseded; appended shared-foundation constraint; merged both inventories without dropping requirements.
Commits: c55396e - Docs: suite-first release order (1.6.10-1.6.27) (Codex).
Checks: all 169 original docs inventory rows retained; all non-release cells unchanged; 70 release-assignment cells updated. Both inventory SHA256 hashes match; owner source/destination hashes match. git diff --check clean; qaFixes162b 9/9 including inventory paths. Initial guessed test filename roadmap.test.ts did not exist; ran the actual inventory test instead.
Codex decision: do not copy the incomplete planning inventory over docs. It lacked 45 ARCH/ENG/IS/LS/SC/FMT/AI/IMM/HW/CC rows; keep those and merge mapped assignments. Original addenda remain unchanged; effective versions resolve through the owner mapping. NF tracking/redaction stays 1.6.22 while compositing moves to 1.6.15. No product code changed.
