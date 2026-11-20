# FIX-QA-1.6.17-ui-gate

Agent: cursor
Result: done

Journey: n/a (qa:ui gate fix).

Cleared QA-1.6.17 qa:ui blocking: design-check-allow on CreditsEditor + TimelineView raw colours; axe-safe `W−`/`W1`/`W+` aria-labels; refreshed 12 video baselines for the deliberate Generators toolbar (FIX-REVIEW-1.6.17-ml) with cause table. Gallery medium 0.20%/0.21% left (not blocking).

Commits: `859a73512`, `113867b4e`, (this).
Evidence: `qa:ui` pr `PASS … blocking 0` (731 checks, 724 pass, 2 medium gallery fail); `npm test` 6234 pass / 0 fail / 10 skip; `design:check` OK; `restore-baselines` 0 dirty.

Full report: planning/reports/FIX-QA-1.6.17-ui-gate.md
