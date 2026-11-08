## STATE (updated 2026-11-08 by claude)
Last commit: b48641e7 1.6.8 UX: UX-login-avatar-gradient report
Done: gate cleared; MidiPortInput.h and lock-screen IPC read; typecheck clean
Next action: run queue/3446-REVIEW-1.6.8b-remaining-audit.md checkpoints 1-7
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: REVIEW-1.6.8

## Goal
Review every 1.6.8 commit and task against its copied authoritative acceptance, security first. Review all haiku task outputs. Use senior-engineer and qa-engineer per repository review instructions for architectural/security review, without parallel work on shared files. Audit native RT isolation, MIDI queue overflow/recovery, plugin boundary readiness, protected capture/derived/diagnostics/backups, old/new formats, changed-file i18n, honest UI availability and all C-stage carryovers. Fix small issues; queue larger fixes before QA. Verify no silent dropped requirements.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.8 = quantize/humanize/swing/groove (D6), chord pads/scale lock/arpeggiator (D7), sampler + multisample mapping (D10-D11), drum rack/step editor (D12), shared sample browser + slicing (D13), CARRY-3 audio clip edit controls/take lanes, CARRY-4 derived audio actions, MX-1 mixer strip basics, MX-3 clip gain, MX-4 pan law, MU-7 tuner/metronome. What's new to try: sampler, drum machine, chord pads, a proper mixer strip. Gate/review ONLY the tasks of this release (3430-3441); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".


UI/UX excellence gate (owner 2026-11-07 05:05; roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md): run `npm run qa:ui`; review planning/reports/qa-ui-1.6.8.md; any critical/high failure (lost feature, broken shortcut, inaccessible control, clipped/hidden control, theme breakage, pop-out/dock regression) blocks release. Check acceptance items 1-10 of the directive across major workspaces and record evidence.

## Hand-off from qa:ui gate (UX-ui-qa-gate-d, Claude, 2026-11-07)
- medium: confirm the flake fix with two consecutive `npm run qa:ui` pr runs (0 visual fail); the run after the baseline re-take had 0 visual fails, a second identical run was not repeated (time box). See docs/FLAKY.md.
- medium (untested, by design): login, live, capture, image, documents have no command/window/flag in this build; each release that adds one must add its driver.
- medium (test limit): the toast row measures the shared `.toast` rule with a probe element, because no stable UI action raises a toast; a real-trigger check is still open.
- Not open: critical/high none. Details: planning/reports/qa-ui-1.6.8.md.


## Mockup fidelity (manager 2026-11-07 18:06 PT)
Before review: 3444a fixtures, 3444b Home/Login/Onboarding, 3444c Video Studio, 3444d Music Studio, 3444e Combined must be done. REVIEW checks the side-by-side tables in their reports; any screen that clearly does not look like its planning/designs/concept PNG is a high finding.

Manager note 19:22 PT (slice cap): Home/Login/Onboarding fidelity has used its 3 extra slices (3444bb, 3444bbb, 3444bbbb). Any items 3444bbbb leaves undone are NOT re-sliced: treat each as a HIGH finding here, fix it in this review, and record the side-by-side vs HomeV2/Login/Onboarding PNGs (see designs/concept/INDEX.md).

GATE (manager 19:58 PT): before doing anything else, read planning/reports/fidelity/SIGNOFF.md. If Brand (logo/app icon), Home, Login, Onboarding, Video, Music, Combined, Documents, Browser or Player has no latest line with PASS, set Status: blocked, write "needs manager sign-off: <screens>" in the report and stop. Never edit SIGNOFF.md.

Review must also walk every dialog/prompt/toast/splash/installer screen against designs/concept/DialogsV1.png and list mismatches as high findings (fix in review or queue before release).


Manager 08:50 PT (gate scope): Documents studio is NOT part of 1.6.8 (deferred to 1.6.12, owner-approved; INDEX.md build targets). Its latest SIGNOFF line "MISSING, planned 1.6.12" satisfies the gate. All other gate screens have a latest PASS. Proceed with the full review now. Also cover: f9m native MIDI input path (RT safety: no alloc/lock/IPC wait on the audio thread, held-note bitmap bounds), and f7f40c49 lock-screen IPCs at a high level (3445b goes deeper).
