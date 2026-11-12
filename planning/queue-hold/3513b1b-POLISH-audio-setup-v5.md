# Task

Status: queued
Model: opus
Agents: claude-opus
Id: POLISH-audio-setup-v5
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-ASIO2b-settings-audio-review
Owns: src/renderer/src/components/CommandSearch.tsx (focus restore only), src/renderer/src/App.tsx (audio setup dialog block only), src/renderer/src/components/music/AudioDeviceSetup.tsx, planning/app/checks/asio2b-audio-settings.mjs, planning/reports
Must-not-touch: WASAPI behaviour, saved project format, engine requests, baselines, SIGNOFF.md
Tests: npm run typecheck; harness asio2b-audio-settings at 1366x768 + 1440x900; full npm test before the last commit (CSS rule)

# Goal
Visual polish v5 leftovers from the single fix round of the Audio device setup review (review-loop cap: held here, not another review).

## Checkpoints
1. Focus return: when Audio device setup is opened from Command Search and closed with Esc, focus goes back to the element that had focus before Command Search opened (not body). Done when: harness "FOCUS AFTER ESC" is not BODY.
2. ASIO preview in the real dialog: only if a renderer test-hook flag exists that is off in every user build (unpackaged + MM_TEST_HOOKS=1); otherwise record why not. Done when: asio2b-asio-dialog-<theme>-<size>.png shots or a written reason.
3. Studio/Hardware dialog identity: manager decides whether the dialog should show the skin (today the tokens differ slightly: studio --panel #16181d, hardware #14161a vs mirage #171a21). Done when: decision recorded; shots if changed.

## Manager decisions (from FIX-DAW-ASIO2b-settings-audio-review)
- InfoTip ("i") is the explanation button; no new "?" control.
- No behaviour, saved-value or engine change.
