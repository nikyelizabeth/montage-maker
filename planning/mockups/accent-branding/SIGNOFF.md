# SIGNOFF — Accent-matched branding + avatar mockups

**Task:** DESIGN-accent-matched-branding-and-avatar-mockup  
**Boards:** open HTML in `planning/mockups/accent-branding/` (Lane C: no GPU/PNG capture this session)  
**Spec:** [SPEC.md](./SPEC.md)

## How to review

1. Open each board in a desktop browser from the worktree path.
2. Check the acceptance rows below.
3. Manager: set **Verdict** and date. PNG screenshots (optional) may be added later by a UI lane with harness; absence of PNG does not block design SIGNOFF if HTML boards pass.

## Acceptance checklist

| # | Criterion | Board | Pass? |
|---|---|---|---|
| 1 | Appearance shows **Match logo and AI button to accent** | 01 | |
| 2 | Custom accent defaults the option **ON**; **Brand colours** restores default in one click | 01 | |
| 3 | Live update of mark + MIRAGE wordmark + AI when accent/option changes | 01 | |
| 4 | Login/sign-in demo stays default brand while in-app preview tints | 01 | |
| 5 | Matrix shows **4 accents × Mirage + Light** with mark/wordmark/AI | 02 | |
| 6 | Grey / near-black / near-white fall back to safe/default brand | 02 | |
| 7 | High contrast uses **solid** (no gradient) | 02 | |
| 8 | Picker offers colour / library / PC / project frame + crop zoom/drag + reset | 03 | |
| 9 | Storage note: local, ≤24 KB / ≤128, same protection as profile; nothing uploaded | 03 | |
| 10 | New-profile step skippable; empty sources hidden unless simulated media | 04 | |
| 11 | Protected-profile note + tests listed for build task | 04 | |
| 12 | SPEC states exports / splash / installer / taskbar icon stay default brand | SPEC | |

## Explicit non-scope (must remain true)

- No login redesign.
- No logo master file edits.
- No product `src/` in this task.

## Manager SIGNOFF

| Field | Value |
|---|---|
| Verdict | PASS-with-notes |
| Date | 2026-11-11 15:35 |
| Reviewer | Manager (Claude); boards 01-04 rendered in Chrome |
| Notes | Criteria 1-12 met in intent. Build notes: (a) board 02 swatch row cells render empty — in the build show each accent swatch; (b) "Light" section heading and the board 01 "Login / sign-in (always default brand)" heading are near-invisible light-on-light text — headings must meet contrast in every theme; (c) the Match option must default ON for a custom accent as specified (board shows it unchecked with the default pink, which is fine); (d) avatar picker: hide Library/Project frame sources when empty (as specified); crop circle draggable + zoom. |
| PNG follow-up needed? | Yes — optional harness shots after build; design SIGNOFF may proceed on HTML |

**Agent:** cursor — boards + SPEC delivered 2026-11-10; awaiting manager.
