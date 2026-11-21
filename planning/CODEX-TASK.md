## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) LIVE-blur-frame adapters
Done: cp1 audit, cp2 pure adapters + tests (20/20), help section, MAP
Next action: follow-up planning/queue/1200b-LIVE-blur-frame-model-and-ui.md (model pack, wiring, Inspector controls)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: LIVE-blur-frame
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: yes
Depends: LIVE-scenes-sources, LIVE-filters
Owns: Live local background blur/removal (LV-4) + webcam auto-framing (LV-10) adapters via AI foundation local models; controls UI hooks; tests/trajectory fixtures; docs/help/live/*; DEPENDENCIES.md model licences; narrow symbols from LIVE-contract
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; purchases; cloud inference; blocking the program on model timeout; RTMP/network send; hardware/driver settings; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-blur*.test.ts test/live-framing*.test.ts (create or map at cp1); full npm test + build before final; hw.ps1 only when Owner-present
Patent: Aâ€“E user-initiated only; local-only inference

# Goal
Ship webcam background blur/removal (local segmentation via AI foundation; quality modes; edge refinement; never blocks the stream â€” falls back to off with a notice) and auto-framing (keeps subject centred with smooth motion and limits; explicit enable; subject-loss holds safe framing). Combined as one feature Id to stay within the â‰¤8 feature budget.

# Acceptance
- Blur: synthetic fixtures verify modes; timeout/unavailable â†’ off + notice without dropping program frames; recorded frames match preview parameters.
- Framing: moving-subject trajectory verifies bounds/smoothness; disable restores intentional crop; inference timeout skips optional work without dropping program.
- Explicit enable only; local-only; no cloud upload of frames.
- Help + harness shots; unfinished stays dark.
- Null-device CI path; Owner-present for real webcam evidence only.
- Model licences recorded; no GPL; no brand names of third-party products.

# Checkpoints
1. Audit AI foundation + LIVE-contract + drafts LIVE70-background-* / auto-framing; pin Owns/tests/models. Done when scope bounded or 1.7.0b split filed.
2. Implement blur + framing adapters + controls. Done when fixtures quote real output; fallback paths tested.
3. Help/shots + typecheck + targeted + final full test/build; Owner-present optional.

# Manager decisions
- Combined LV-4 + LV-10 in one Id (map lists both). If oversized, split framing to 1.7.0b preserving acceptance.
- No dedicated UIREVIEW unless activation adds a full screen (Inspector controls reviewed with scenes/sources).

# Manager decisions (2026-11-21 20:05 UTC)
- Agents must NEVER create planning/OWNER-PRESENT or planning/QUIET. Real-device steps only if planning/OWNER-PRESENT already exists and is dated today; otherwise null-device path only and report real-device evidence as not done.
- Never change hardware/driver settings, gain, INST, Focusrite Control. Test windows on desktops 2/3/4; never close the owner's apps.
- No network sending, no RTMP/RTMPS, no OBS/libobs, no kernel driver, no AWS/hosting, no purchases, no GPL/AGPL (LGPL only dynamically linked). Browser sources load only URLs the user explicitly adds (no default remote URLs). Local AI models: no download or network call without explicit user opt-in.
- Capture/Live: explicit user start, always-visible indicator + one-click Stop; dark behind dev flag; nothing added to docs/automation/exposed-commands.json.
- No install/uninstall of any Montage Maker installer (installer HOLD).
