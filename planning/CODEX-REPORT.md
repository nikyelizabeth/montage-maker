# PQ-3: i18n foundation and touched-area extraction
Agent: claude
Result: partial (foundation done; in-app pseudo-locale check and first-screen extraction moved to 3455b-PQ-3b)

Journey status: no creator journey changed; no user-visible text moved.

What was done: ADR docs/adr/2026-11-09-i18n-layer.md (in-house layer on Intl, no dependency); src/shared/i18n.ts + i18nCatalogue.ts (ICU-subset plurals/placeholders, number/date/duration/size formats, en-XA pseudo-locale); test/i18n.test.ts 6/6; npm run lint:i18n (new hard-coded text in changed renderer TSX, physical CSS in changed .css); MAP regenerated; CHECKLIST 1.6.9 PQ-3 section.

Commit: 4cc14b8e (code + docs), report/log/status commit follows.

Tests: test/i18n.test.ts pass 6/6; typecheck clean; lint:i18n OK on uncommitted state, and FAILs correctly on a reverted TSX and CSS probe; lint:boundaries no new violations; docs:map:check current; build OK; full npm test 3063 total, 3061 pass, 1 fail (pre-existing RenderMixDialog raw-controls, test/ui/qaUi.test.ts:94, "6 raw controls, allowed 4"), 1 skipped.

In-app: none (no screen uses t() yet). Pseudo-locale 1280x800/4K check is in 3455b-PQ-3b.

Follow-ups: planning/queue/3455b-PQ-3b-i18n-first-screen-pseudo-check.md.
Full report: planning/reports/PQ-3.md.
