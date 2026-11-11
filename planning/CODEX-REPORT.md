# CODEX-REPORT: FIX-UX-home-card-menu-password-final

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-UX-home-card-menu-password-final.md

Journey: Home → card ⋯ → Add password → recovery key → protected card menu works end to end in Mirage, Light, High contrast (1440x900) and Mirage 1366x768; no stage regressed.
- Fixed: the Password field hint is now a `ui-hint` under the field (aria-describedby), no `title` tip over the confirm field (`ProjectProtection.tsx`).
- Fixed: harness check uses real CDP pointer/keyboard input, dismisses the recovery key by its own "I've saved it" button and asserts no dialog/backdrop remains; 65/65 passed.
- Probe: with the modal open, a real ⋯ click and Tab never reach the card menu; no change needed.
- Tests: typecheck clean; homeCardMenu + hubRecentActions 13/13; new protectPasswordHint 1/1.
- Not done (queue-hold): menu anchoring at the card's left edge, badge overlap → planning/queue-hold/3481a10b1b1a1-UX-home-card-menu-polish-v5.md.
