# UX-home-shell-150-width
Agent: Claude
Result: done

## What
Home top bar overflowed at 150% scale (911 CSS px, page 957 px wide). Added `@media (max-width: 960px)` rules in `src/renderer/src/styles.css` (Home shell block): tighter tab padding/gap, search min-width 56 px, key hint `kbd` hidden (search still opens Ctrl K), smaller row gap/padding. No feature removed; menu row untouched.

## Evidence
- New check `planning/app/checks/ux-home-shell-150-width.mjs`: PASS at 100% (sw 1366 = iw 1366) and PASS at 150% (sw 911 = iw 911, no wide elements).
- `npm run typecheck`: clean. `npm test`: pass 2873, fail 0, skipped 1. `npm run build`: ok.

## Not done
Nothing outstanding.
