## STATE (updated 2026-11-23 by Claude)
Last commit: 22596dcae LP-guests: pure guests session model
Done: checkpoint 1 (go/no-go: media plane NO-GO, honest stub), checkpoint 2 (model + 12 tests), checkpoint 3 (typecheck ok; no deps added)
Next action: follow-up 2250a14b-LP-guests-adapter-panel.md (main service, IPC, GuestsPanel)
Failing: none
Files in progress (uncommitted): none of mine (worktree was already dirty on entry)

# Task

Status: done
Id: LP-guests
Release: 1.8.6
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: LP-contract
Owns: src/shared/live/ guests session model (new pure); src/main/ guest invite/signalling adapter (no mandatory paid relay); src/renderer/src/components/live/ guests panel only; test/live-guests*.test.ts; docs/MAP.md if regenerated; planning/reports/LP-guests.md; docs/DEPENDENCIES.md if WebRTC stack added
Must-not-touch: captions/switch/graphics/soundboard/replay UI files; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; OBS/libobs; auto-connect without user start; purchasing relay accounts
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-guests*.test.ts; fixtures: explicit start, visible LIVE/guest indicator, one-click Stop, recording notice, protected refuse, decoy no new channels; real network only OWNER-PRESENT
Patent: WebRTC/signalling notes â€” record in report

# Goal
Ship **remote guests** (SF-19): short-lived scoped invitations + signalling without mandatory paid relay; encrypted transport where used; explicit join approval; guest media + recording notice. Fold P-guests-session + P-guests-media. If licence blocks media plane: ship invite UI + honest unavailable (see 90-DEFERRED 1.8.6b).

# Acceptance
- No guest network until user starts; visible indicator while connected; one-click Stop ends all guest channels.
- Decoy/hidden profiles reach no new channels; keys never in project files.
- Behind `liveStudio`; nothing in exposed-commands.json; no GPL.

# Done when
Targeted tests + typecheck green; licence outcome recorded.

# Checkpoints
1. Audit LP-contract + licensing for WebRTC. Done when go/no-go written.
2. Implement session + media or honest stub. Done when fixtures pass.
3. Typecheck + tests; DEPENDENCIES; commit.

# Manager rules (1.8.6 Live Studio pro)
- Explicit user start + visible indicator + Stop; no purchases; OWNER-PRESENT for real calls; PREP asks manager if version unclear.

# Manager decisions
- Merge session + media; paid relay stays owner-only deferred.
