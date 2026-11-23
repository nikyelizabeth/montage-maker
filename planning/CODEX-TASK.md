## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) FIX-MIX-v3-workspaces-review
Done: 1, 2, 3, 4, 5, 6, 7 (re-review already queued as 2160a06c)
Next action: none; task done, re-review 2160a06c runs next.
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning/baselines/nodeEdit.ts/styles.css left untouched)

# Task

Status: done
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-MIX-v3-workspaces-review
Release: mixer-v3
Lane: A
Size: small
Depends: UIREVIEW-MIX-v3-workspaces
Owns: src/renderer/src/components/music/mixerConsole.tsx, src/renderer/src/components/music/mixerConsoleModel.ts, src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/mixer.css, src/renderer/src/components/music/mixerNav.tsx, test/mixerV3Workspaces.test.tsx, docs/help/music/mixer-views.md, planning/reports/FIX-MIX-v3-workspaces-review.md, planning/queue/2160a06bb-UIREVIEW-MIX-v3-workspaces-fix.md
Must-not-touch: native/, src/shared/commands.ts (no new commands), project format, baselines, planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/mixerV3Workspaces.test.tsx test/mixerV3Nav.test.tsx; AGENT-PROMPT rule 8 UI gate set

# Goal
Fix the medium findings of planning/reports/UIREVIEW-MIX-v3-workspaces.md (read its table first). Layout/view state only: no level, route, sound or project change.

## Manager decisions (made by the reviewer)
- Mix focus becomes a sub-state of Live, not the whole Live workspace. Entering Live turns focus on. Esc / Exit focus turns focus **off and stays in Live**, so large M/S/R, scenes and banks remain. Leaving Live is done only with the switcher (or Ctrl K `music.console*`).
- Esc handles the innermost state only: a VCA spill closes first. Focus exits on the next Esc.
- The channel-list default per workspace must not overwrite the user's remembered choice. Remember the user's own value, then restore it when leaving Live/Vocal.
- In focus, the overview row stays visible (board MixerV3-live.png shows it). Focus hides the Add row only.

## Checkpoints
1. **Esc scope (review #1).** Add `focus` to the console state (pure model in mixerConsoleModel.ts): `pickConsole('live')` â†’ focus on; `leaveFocus` â†’ focus off, id unchanged. Banner hides when focus is off; Live panel and `.mx-big` stay. Done when: model tests prove Esc in Live keeps id 'live' with focus false, and a second Esc does nothing.
2. **One Esc, one action (review #2).** The spill Esc handler (Mixer.tsx ~1003) calls `e.preventDefault()` when it closes a spill (the focus handler already skips `defaultPrevented`). Done when: component test with spill open + Live focus shows that one Esc closes the spill only and the console stays 'live' with focus on.
3. **Channel list preference (review #3).** Switching workspace no longer forces `setChannelNavOpen(false)` for Mixing/Recording/Mastering. Live/Vocal open the list and remember the prior value; leaving them restores it. Done when: test: user opens list in Mixing â†’ Mastering â†’ Mixing keeps it open; user closed list â†’ Live (open) â†’ Mixing (closed again).
4. **Overview in focus (review #4).** `MixerOverview` is no longer gated on `layout.focus`; focus hides the Add row only; banner text updated ("Add row hidden Â· Esc exits focus Â· audio unchanged"). Done when: test asserts overview present in Live focus.
5. **Rec armed readout (review #7, low, cheap).** Recording panel shows "Rec armed Ã—N" (count of armed tracks, read-only status, `role="status"`). Done when: test with 2 armed tracks shows "Ã—2".
6. Help: update docs/help/music/mixer-views.md Console workspaces section (Esc exits focus, not Live). Run the rule 8 UI gate set and typecheck; quote output. Harness: if planning/NO-APP-HARNESS exists, write "harness paused" and add `npm run mockup:shoot` only if it covers the Mix page; otherwise shoot Live (focus on/off) and Recording at 1366Ã—768 and check header wrap (review #11).
7. Report planning/reports/FIX-MIX-v3-workspaces-review.md with a before/after table per item. Queue the re-review `planning/queue/2160a06bb-UIREVIEW-MIX-v3-workspaces-fix.md` (copy the structure of the parent UIREVIEW task; Status: ready; Model: opus; Depends: FIX-MIX-v3-workspaces-review; review-loop cap: this is the final review, so further differences go to queue-hold for visual polish).

Commit each checkpoint with git; subject ends "(Claude)" or your agent name.

## Clip content must stay visible (owner 2026-11-23 02:52)
Video filmstrips, audio waveforms, MIDI note previews and drum hit previews are never removed or hidden. (Mixer only; no clip surfaces touched.)
