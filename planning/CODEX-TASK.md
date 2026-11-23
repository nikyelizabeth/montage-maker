# Task

Status: done
Kind: review
Id: REVIEW-mixer-v3
Release: mixer-v3
Lane: A
Model: sonnet
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: MIX-v3-names-fader-trim, MIX-v3-sections-eq-gate, MIX-v3-pin-search-nav, MIX-v3-monitor-cues, MIX-v3-snapshots, MIX-v3-workspaces, MIX-v3-customize-clipboard, MIX-v3-sends-inserts, MIX-v3-meters-loudness, MIX-v3-routing-dock, MIX-v3-folders-groups, MIX-v3-stereo-focus, MIX-v3-ref-sidechain, MIX-v3-suite-gaps, MIX-v3-help-beginner, UIREVIEW-MIX-v3-names-fader-trim, UIREVIEW-MIX-v3-sections-eq-gate, UIREVIEW-MIX-v3-pin-search-nav, UIREVIEW-MIX-v3-monitor-cues, UIREVIEW-MIX-v3-snapshots, UIREVIEW-MIX-v3-workspaces, UIREVIEW-MIX-v3-customize-clipboard, UIREVIEW-MIX-v3-sends-inserts, UIREVIEW-MIX-v3-meters-loudness, UIREVIEW-MIX-v3-routing-dock, UIREVIEW-MIX-v3-folders-groups, UIREVIEW-MIX-v3-stereo-focus, UIREVIEW-MIX-v3-ref-sidechain, UIREVIEW-MIX-v3-suite-gaps, FIX-MIX-v3-names-fader-trim-review, UIREVIEW-MIX-v3-names-fader-trim-b, FIX-MIX-v3-sections-eq-gate-review, UIREVIEW-MIX-v3-sections-eq-gate-b, FIX-MIX-v3-pin-search-nav-review, UIREVIEW-MIX-v3-pin-search-nav-b, FIX-MIX-v3-workspaces-review, UIREVIEW-MIX-v3-workspaces-b, FIX-MIX-v3-meters-loudness-review, UIREVIEW-MIX-v3-meters-loudness-b
Owns: planning/reports/REVIEW-mixer-v3.md; small FIX commits only inside mixer-v3 Owns; FIX-REVIEW-mixer-v3-ml queue-hold file if needed
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); queues except naming FIX follow-up in queue-hold

Tests: npm run typecheck; relevant mixer/music tests; security-sensitive paths sonnet review; full suite only if FIX touches broad surface

# Goal
Review every mixer-v3 commit against this pack: security first (sealed projects, no plaintext leaks, no exposed-commands creep, decoy), then Mix console correctness vs V3.2 boards / Top-30. Fix small; follow-up the rest.

# Acceptance
- Report: critical/high/medium/low with evidence; 0 critical/high open or FIX-REVIEW-ml queued.
- UIREVIEW verdicts considered; review-loop cap respected (one UIREVIEW â†’ one FIX â†’ one re-review).
- Controller/OSC not shipped; talkback/HW not falsely claimed without OWNER-PRESENT evidence.
- Unfinished features not clickable.

# Done when
REVIEW report committed; Status readyâ†’done (or blocked with FIX Id).

## Manager rule (FIX-REVIEW file)
- Overrides Must-not-touch for this one file: if you find any medium (or higher) finding, write planning/queue-hold/2160z1a-FIX-REVIEW-mixer-v3-ml.md yourself (Status: queued, Lane: A, Depends: REVIEW-mixer-v3, Owns/Goal naming each finding). If there are none, edit planning/queue-hold/2160z2-QA-mixer-v3.md and remove FIX-REVIEW-mixer-v3-ml from its Depends line. Do one or the other before you finish, so QA never starts early.

## Clip content must stay visible (owner 2026-11-23 02:52: "I like how on the video editor you can see what is in clips and on music you can see the track waveform"):
- video clips keep their filmstrip thumbnails;
- audio clips keep their waveforms (readable at every track height, scaled with zoom);
- MIDI clips keep their note previews;
- drum clips keep their step/hit previews.
A mockup that draws clips as plain colour bars is a simplification and does not change this. Never remove or hide thumbnails/waveforms. New colours and badges sit ON TOP of the content, and track colour only tints the clip header/edge.
