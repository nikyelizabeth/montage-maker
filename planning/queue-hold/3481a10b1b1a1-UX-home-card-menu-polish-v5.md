# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UX-home-card-menu-polish-v5
Release: next
Lane: A
Size: small
Depends: FIX-UX-home-card-menu-password-final
Owns: src/renderer/src/components/HubRecentCard.tsx, src/renderer/src/styles.css (.hub-recent-* / .hub-kind-badge rules only), planning/app/checks/ux-home-card-menu-password.mjs, planning/app/shots/home-card-menu/
Must-not-touch: native/, project encryption/keyring logic, any qa:ui baseline

# Goal
Visual polish v5 leftovers from FIX-UX-home-card-menu-password-final (review-loop cap reached; held for the polish batch).

## Checkpoints
1. Card ⋯ menu anchoring: at 1440x900 the menu opens at the card's left edge (x≈4) and covers the card name and the "Protected" pill. Anchor it to the ⋯ button (right-aligned under/over it, inside the work area). Done when: home-card-menu-protected.png shows the menu next to ⋯ with the pill readable, all themes.
2. Badge overlap: "1 gap in coverage" sits over the blue kind pill on the Home card. Lay the badges out without overlap. Done when: Home shot shows both badges fully readable at 1440x900 and 1366x768.
3. Re-run `hw.ps1 check planning/app/checks/ux-home-card-menu-password.mjs` (must stay 65/65), full `npm test` (CSS change), commit.

## Manager decisions
- Keep the Add password dialog's disclosure paragraphs.
- The modal already blocks pointer and Tab to the card menu (probe in the final fix); no change needed there.
