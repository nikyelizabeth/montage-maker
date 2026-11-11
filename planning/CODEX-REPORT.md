# CODEX-REPORT: UIREVIEW-UX-home-card-menu-password-and-rename

Agent: claude-opus
Result: done (verdict FAIL, fix task queued, last review round)
Full report: planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md

Journey: unchanged (review only, no product code changed).
- Pass: no tooltip on menu rows; the menu closes when Add password… opens its dialog; rows are correct for unprotected and protected projects; menu row present.
- Medium: the Password field's native `title` tip covers the "same password again" input (`ProjectProtection.tsx:242`).
- Medium: the protected-menu shot still shows the recovery-key dialog open under the menu (check dismiss step not verified; menu opened by script click through the modal).
- Medium: no Light, High contrast or 1366x768 evidence.
- Follow-up: planning/queue/3481a10b1b1a-FIX-UX-home-card-menu-password-final.md (Opus, Lane A). No further UIREVIEW (review-loop cap).
