# UIREVIEW-MIX-v3-pin-search-nav

Agent: claude-opus (independent reviewer; did not build this screen)
Result: done
Verdict: **FAIL (medium)**. The visual and command work matches the boards closely. One medium gap: no help page and no
queued help follow-up for a user-visible feature (HD-1 rule). The fix is a small task:
`planning/queue-hold/2160a03a-FIX-MIX-v3-pin-search-nav-review.md`, then re-review `2160a03b`.

## Evidence used
- Boards (read as images): `planning/designs/concept/MixerV3.png`, `MixerV3-vocal.png`, `MixerV3-inspector.png`.
- App shots: **none**. Harness paused (planning/NO-APP-HARNESS) and the builder report lists no shots. I judged from code:
  `src/renderer/src/components/music/mixerNav.tsx`, `mixerNavModel.ts`, `Mixer.tsx` (lines 955-1048, 1107-1187),
  `mixer.css` (lines 346-365), `src/shared/commands.ts` (lines 356-358), plus the builder's real test output
  (mixerV3Nav 7/7, full suite 7489/7502 → command-map row fixed, build ok).
- Searched `docs/help/**` for "channel search / Filter channels / channel list": no matches. Searched queue, queue-hold and
  queue-b for a follow-up: none.

## Difference table

| Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|
| Channel search | "⌕ Filter channels…" field in Mix sub-bar, before All/Tracks/Buses/FX | shared `SearchField` "Filter channels…" placed after the type pills; Esc clears; "No channel matches" status | order swapped (harness ids kept) | low |
| Search matching | (not shown) | every name word, or the track number "6"/"#6" | a purely numeric query only matches the number, so a track named "808" is not found by typing "808" | low |
| Type pills | All · Tracks · Buses · FX | All · Tracks · Buses · FX returns · VCAs (real-data only) | extra pills only when they have data | none |
| Overview row | colour squares + "Overview" label under monitor bar, every channel incl. folder + Master (white) | chips for fader strips on screen (folder and Master not listed), label after chips, under the sub-bar | folder/Master chips missing; Monitor bar is out of scope (item 6/7) | low |
| Overview pinned / selected | selected square outlined (Vox lead); pins visible on strips | pinned amber ring (`--warn`), selected `--accent` outline | matches | none |
| Overview keyboard | n/a | each chip is a tab stop (`IconButton`); selected chip's `outline` rule can mask the focus ring | 15-50 tab stops before the strips; focus on a selected chip hard to see | low |
| Overview target size | small squares | 16×14 px, 4 px gap | under the 24 px target-size guideline, same as board; mouse users fine, `title`/aria label "Go to 6 Vox lead" present | low |
| Sidebar header | "Channels" + ⌫ close | "Channels" + × `IconButton` | glyph differs | low |
| Sidebar rows | dot · name · number, selected row highlighted | same + ☆/★ bookmark button per row; selected = pressed `Button` | ☆ added (board has no way to add a bookmark) | none (justified) |
| Bookmarks | BOOKMARKS with Vox lead, Drum bus buttons | Bookmarks list (session) or "None yet: ☆ a channel" | matches | none |
| History | HISTORY Prophet, Bass | last 4 single-strip picks | picks are only recorded while the sidebar is open (`useEffect` lives in `MixerNavSidebar`), so opening the list after working shows "No picks yet" | low |
| Sidebar position | full-height left column, Bookmarks/History at the bottom beside VCAs/monitoring | 184 px column inside `.mx-board` beside the strips; Bookmarks/History under the list | layout simplified, content same | low |
| Sidebar default | off on Mixing, on in Vocal and Inspector workspaces | off by default; on via Mixer view options › "Channel list" or Ctrl K; remembered per profile | MISSING-with-reason: console workspaces not built (Top-30 item 9) | low (accepted) |
| Hidden strip rows | n/a | rows of strips the user hid are disabled with a reason in the title; search/filter/spill-hidden rows clear the view and jump | honest UI | none |
| Commands | n/a | `music.mixerFindChannel`, `music.mixerChannelNav`, `music.mixerPinSelected` in the registry, held, View group, Mix page only | registry ok, no duplicate controls | none |
| CONSOLE workspaces, More ▾, Monitor bar, cue buttons, drag handles | in header / strips | not built | out of scope (other Top-30 items) | n/a |
| 1366×768 | n/a | sidebar off by default; search `flex: 0 1 200px`, min 120 px; overview wraps | fits on paper; not shot (harness paused) | untested |
| Help page | n/a | **none**: `docs/help/music/mixer-views.md` and siblings do not mention search, overview, channel list, bookmarks or Pin selected; no follow-up queued | user-visible feature without help (HD-1) | **medium** |
| Clip content rule | n/a | mixer only, no clips touched | n/a | none |

## UX check
- Duplicate controls: none. "Search everything" (Ctrl K, global) and "Filter channels…" (console) have different scopes.
- Priority tier: search + overview Primary (always on the Mix page); channel list Secondary (view options / Ctrl K); Pin selected
  Rare (Ctrl K). Fits the board's "beginner collapse" intent.
- Labels: clear ("Filter channels…", "Channel list", "Go to 6 Vox lead").
- Clutter: low. The overview adds one short row.
- Keyboard/focus: see the overview rows above (low).

## MISSING with reason
- Sidebar on by default in Vocal/Inspector: console workspaces not built yet (Top-30 item 9).
- App screenshots at 1366×768 and in each theme: harness paused; the fix task's reviewer shoots them when NO-APP-HARNESS is lifted.

## Follow-ups
- `planning/queue-hold/2160a03a-FIX-MIX-v3-pin-search-nav-review.md`: help page (medium) + cheap low items (history while the
  list is closed, numeric-name search, focus ring on a selected chip).
- Re-review `2160a03b-UIREVIEW-MIX-v3-pin-search-nav-fix.md`, written by the fix task (review-loop cap: one FIX, one re-review).

## Product code
None changed. Harness paused: no app run.
