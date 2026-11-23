# Task

Status: queued
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-MIX-v3-pin-search-nav-review
Release: mixer-v3
Lane: A
Size: small
Depends: UIREVIEW-MIX-v3-pin-search-nav
Owns: src/renderer/src/components/music/mixerNav.tsx, src/renderer/src/components/music/mixerNavModel.ts, src/renderer/src/components/music/Mixer.tsx (nav wiring only), src/renderer/src/components/music/mixer.css (mx-ov-*/mx-nav-* rules only), test/mixerV3Nav.test.tsx, docs/help/music/mixer-views.md, planning/reports/FIX-MIX-v3-pin-search-nav-review.md, planning/queue-hold/2160a03b-UIREVIEW-MIX-v3-pin-search-nav-fix.md
Must-not-touch: native/, project format, docked mixer (MainV3), exposed-commands.json (commands stay held), planning/reports/fidelity/SIGNOFF.md, baselines
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixerV3Nav.test.tsx; AGENT-PROMPT rule 8 UI gate set before the final commit

# Goal
Fix the differences from planning/reports/UIREVIEW-MIX-v3-pin-search-nav.md (verdict FAIL, medium). Keep the change small.

## Checkpoints
1. **Help page (medium).** Add a "Find a channel" section to `docs/help/music/mixer-views.md`: Filter channels (name words or
   track number `6`/`#6`, Esc clears, combines with All/Tracks/Buses), the Overview row (click a chip = select + scroll; amber
   ring = pinned), the Channel list (Mixer view options › Channel list or Ctrl K "Show or hide mixer channel list", remembered
   per profile; ☆ bookmarks and History are for this session), and Ctrl K "Pin or unpin selected mixer strips". Short, truthful,
   no claims about workspaces. Screenshots: if NO-APP-HARNESS exists, write "screenshots pending (harness paused)" in the report,
   not in the help page. Done when: the page has the section and the test files that cover docs/help pass (grep test/ for
   `docs/help` and run those files).
2. **History while the list is closed (low).** Move the "push single selection to history" effect out of `MixerNavSidebar`
   into the Mix page console (Mixer.tsx, non-docked only) so picks are recorded whether or not the list is open. Done when: a
   new test in test/mixerV3Nav.test.tsx selects a strip with the list closed, opens it, and finds the strip under History.
3. **Numeric names (low).** In `channelMatches`, a numeric query matches the track number OR the name ("808" finds a track
   named "808 Kick"); "#6" stays number only. Done when: a pure test covers "808" by name, "6" by number, "#6" number only.
4. **Focus ring on a selected overview chip (low).** The `[data-selected]` `outline` must not hide the shared focus-visible
   ring (e.g. draw selection with `box-shadow` or a different outline offset, tokens only). Done when: CSS uses tokens only and
   the component test still passes; note the choice in the report.
5. Write `planning/queue-hold/2160a03b-UIREVIEW-MIX-v3-pin-search-nav-fix.md` copying the structure of
   planning/queue-hold/2160a02b-UIREVIEW-MIX-v3-sections-eq-gate-fix.md (Kind: uireview, Model: opus, Depends:
   FIX-MIX-v3-pin-search-nav-review, targets MixerV3.png / MixerV3-vocal.png / MixerV3-inspector.png; if the harness is back,
   shoot Mix page with the channel list off and on at 1366×768 in Mirage + Light + High contrast). This is the LAST review round
   (cap: one UIREVIEW → one FIX → one re-review); further polish goes to visual polish v5.
6. Report + commit (one commit), subject ends `(Claude)`.

## Manager decisions (made by the reviewer)
- Not in scope, keep as accepted lows: search field after the type pills (harness ids), × close glyph, 184 px sidebar inside the
  board instead of a full-height left column, folder/Master chips absent from the overview, 16×14 px chips (board size),
  sidebar off by default until console workspaces (Top-30 item 9).
- Overview chips stay individual tab stops in this fix; a roving-tabindex group is a polish-v5 item if a reviewer asks.
- Commands stay held; no shortcuts added.

Never weaken tests. Never remove existing mixer features.
