# DAW-CARRY-5c: video pop-out allowlist, Music mixer pop-out meters, invoke exception docs
Agent: claude-opus
Result: done

Journey status:
- Video editor multi-window (Timeline / Properties / Library / Mixer / Jobs pop-outs): **works** with a per-panel allowlist — harness carry5c-video-allowlist 14/14 (in-scope edits reach the editor, real Notes typing in a Properties pop-out lands and the Timeline pop-out's Undo reverts it; out-of-scope patches refused unrun).
- Musician multi-window: the Music mixer pop-out's strip and Master meters now **move** while playing — harness carry5c-popout-meters 9/9 (strip peak -2.5 dBFS = fixture, ≤ 30 Hz, no input level, closing stops the relay).
- No passing journey stage regressed (full suite: only the pre-existing qaUi RenderMixDialog failure).

Commits: 9c8cdce8 (CP1-2), c11ec169 (CP3-4), CP5-6 in the final commit.
- CP1 inventory table + CP2 `VIDEO_PANEL_ROOTS` / ops only from Timeline / Jobs+Preview nothing.
- CP3 relay design, senior-engineer (sonnet) approve-with-changes, all blockers implemented in CP4.
- CP4 relay: `ui:intent` tagged with main's `panelOfSender`; only `musicMixer` may ask; targeted `ui:snapshotTo`; `audio:meters` still editor-only.
- CP5 docs/SECURITY.md "Pop-out windows" section + docs/PHASE-D-INTEGRATION.md windows note; `npm run docs:map:check` → "docs/MAP.md is current."
- CP6 full suite 3057 tests: 3055 pass, 1 skipped, 1 fail = pre-existing `test/ui/qaUi.test.ts` "controls: … RenderMixDialog.tsx: 6 raw controls, allowed 4" (same as 5b). typecheck clean, build OK. The ratchet test showed Mixer.tsx now has one fewer direct `window.api` call → `scripts/ui-layers-allowlist.json` lowered 2 → 1.

Follow-up queued: planning/queue/3454c1-UIREVIEW-DAW-CARRY-5c.md (the pop-out's meters now move = visual change).
Deviations (outside Owns, one-liners required by the checkpoints): src/preload/index.ts (`ui.onIntent` type gains `panel`), src/renderer/src/store/trackMeters.ts (meter source switch), scripts/ui-layers-allowlist.json (ratchet shrink), docs/MAP.md (regenerated).
Full report: planning/reports/DAW-CARRY-5c.md.
