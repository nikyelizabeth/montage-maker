# Task

Status: queued
Kind: uireview
Model: opus
Agents: claude-opus
Id: UIREVIEW-MIX-v3-pin-search-nav-fix
Release: mixer-v3
Lane: A
Size: small
Depends: FIX-MIX-v3-pin-search-nav-review
Owns: planning/reports/UIREVIEW-MIX-v3-pin-search-nav-fix.md
Must-not-touch: src/, native/, test/, docs/, baselines, planning/reports/fidelity/SIGNOFF.md
Tests: none to run beyond reading the fix's quoted output (optionally node --import ./test/ts-hooks.mjs --test test/mixerV3Nav.test.tsx)

# Goal
Re-review ONLY the medium + three lows from `planning/reports/UIREVIEW-MIX-v3-pin-search-nav.md` after the fix
`planning/reports/FIX-MIX-v3-pin-search-nav-review.md`. Targets: planning/designs/concept/MixerV3.png, MixerV3-vocal.png,
MixerV3-inspector.png. This is the LAST round (review-loop cap: one UIREVIEW, one FIX, one re-review). Anything new goes to
queue-hold for visual polish v5, not into another fix round.

## Checkpoints
1. **Medium: help page.** Read the "Find a channel" section of `docs/help/music/mixer-views.md`. Done when: the reviewer
   confirms it covers Filter channels (words, `6`/`#6`, Esc, combines with All/Tracks/Buses), the Overview row (click =
   select + scroll, amber ring = pinned), the Channel list (Mixer view options › Channel list, Ctrl K command, per-profile,
   session bookmarks/History) and Ctrl K "Pin or unpin selected mixer strips", and every claim matches the code
   (`mixerNav.tsx`, `mixerNavModel.ts`, `Mixer.tsx`, `src/shared/commands.ts`).
2. **L1 history while closed.** Read `useChannelHistory` in `mixerNav.tsx` and its call in `Mixer` (non-docked only). Done when:
   the test "history records picks while the channel list is closed" in `test/mixerV3Nav.test.tsx` proves it.
3. **L2 numeric names.** Read `channelMatches`. Done when: "808" finds "808 Kick", "6" finds track 6, "#6" is number only
   (model test asserts all three).
4. **L3 focus ring.** Read `.mx-ov-chip[data-selected]` in `mixer.css`. Done when: selection no longer uses `outline` (the
   shared `:focus-visible` outline stays visible on a selected chip), tokens only, the pinned inset ring is kept.
5. If the harness is back (planning/NO-APP-HARNESS gone): shoot the Mix page with the channel list off and on at 1366×768 in
   Mirage + Light + High contrast and compare with the boards. Otherwise write "harness paused".
6. Write `planning/reports/UIREVIEW-MIX-v3-pin-search-nav-fix.md`: difference table (item | expected | found | PASS/FAIL),
   verdict. Commit with `git add -f`.

## Manager decisions
- Accepted lows from the first review stay closed: search field after the type pills, × close glyph, 184 px sidebar inside the
  board, folder/Master chips absent from the overview, 16×14 px chips, sidebar off by default.
- Overview chips stay individual tab stops; a roving-tabindex group is a polish-v5 item.
- Commands stay held; no shortcuts added.
- Help screenshots are pending while the harness is paused; that is not a finding for this round.
