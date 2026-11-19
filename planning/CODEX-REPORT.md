# FIX-REVIEW-1.6.16-ml
Journey status: no stage regressed; burn-in review copies now correct on range and equal-parts exports (H1 fixed, burn-in ships visible).
Agent: claude-opus
Result: done
Output: 4df411ff7, ff456ec78, e65db1f58, 7355c36fa, 3c89050a4, fce2e8650, cp6 commit

Full report: planning/reports/FIX-REVIEW-1.6.16-ml.md

- All REVIEW-1.6.16 findings fixed: H1, M1–M8, L1–L16.
- Runner autocheck failure (lint:boundaries ratchet, ExportSetup window.api 3 -> 4) fixed: `ratchet ok`.
- Checks: typecheck exit 0; full `npm test` tests 6142 / pass 6132 / fail 0 / skipped 10; `npm run build` ok; docs:map regenerated.
- Harness: fix1616-watermark-preview.mjs PASS (picker fills the image, Preview shows it top-left); shots planning/app/shots/fix1616-wm-{picker,preview}-mirage-1366x768.png.
- Follow-up: planning/queue/0200z1m1-UIREVIEW-FIX-REVIEW-1.6.16-ml.md (one review round).
