# FIX-MIX-v3-pin-search-nav-review

Agent: claude-opus
Result: done

Journey status: Mix page channel navigation (search, overview, channel list, pins) unchanged in behaviour except the fixes below; no journey regressed.

## What / why
Fixes from `planning/reports/UIREVIEW-MIX-v3-pin-search-nav.md` (FAIL, medium + 3 lows).

| Item | Fix | Files |
|---|---|---|
| Medium: no help | New "Find a channel" section (Filter channels, Overview row, Channel list, Pin strips) | docs/help/music/mixer-views.md |
| L1: History only recorded while the list was open | Effect moved to `useChannelHistory(active)` in mixerNav.tsx, called by the Mix page `Mixer` (`!docked`), so picks are recorded with the list closed | mixerNav.tsx, Mixer.tsx |
| L2: numeric names unreachable | `channelMatches`: a plain number matches the track number OR the name ("808" finds "808 Kick"); `#6` stays number only | mixerNavModel.ts |
| L3: selected overview chip hid the focus ring | Selection drawn as an outer `box-shadow: 0 0 0 2px var(--accent)` (pinned + selected combines the inset `--warn` ring and the accent ring); the shared `:focus-visible` outline (`--focus`, offset 1px) now draws on top. Tokens only | mixer.css |

Touched modules: renderer music mixer (mixerNav, mixerNavModel, Mixer nav wiring, mixer.css mx-ov rules), help docs. No project format, command registry, shortcut or native change. Commands stay held.

## Tests (verbatim counts)
- `npm run typecheck`: clean (`tsc --noEmit`, no output).
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Nav.test.tsx`: tests 8, pass 8, fail 0 (new: "history records picks while the channel list is closed"; model test extended with "808" by name, "6" by number, "#6" number only).
- Help tests (`helpCoverage1619`, `helpCoverage1617`, `reach29CombinedMusicLanesHonesty`, `attributionCredits`): tests 15, pass 15, fail 0.
- AGENT-PROMPT rule 8 UI gate set (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts`): tests 113, pass 113, fail 0.
- Full `npm test` (CSS changed): tests 7511, pass 7499, fail 0, cancelled 0.
- `npm run docs:map:check` was stale -> `npm run docs:map` regenerated docs/MAP.md (3233 inventoried files).

## In-app checks
Harness paused (planning/NO-APP-HARNESS). Help screenshots pending (harness paused).

## Follow-ups
- `planning/queue-hold/2160a03b-UIREVIEW-MIX-v3-pin-search-nav-fix.md` — last re-review round (cap).

## Deviations
None. Pre-existing dirty planning/ files in the worktree were left uncommitted.
