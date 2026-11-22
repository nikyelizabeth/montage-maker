# Task

Status: queued
Id: SF17-ai-dubbing
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/main/ai/, src/main/enhance/, src/shared/documents/ (captions and voiceover source only), src/renderer/src/components/ (dubbing panel), test/dubbing*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, the original audio track (never modified)
Tests: npm run typecheck; test/dubbing*.test.ts (new); test/assistant*.test.ts; full npm test and npm run build before the release's last commit
Depends: AI-P-provider-registry, AI-routing-per-task (5205), AE11-voice-isolation-stems-dereverb
Output: validated commit SHA(s), test output, dubbing preview screenshot

## Goal
AI dubbing (SF-17): translate and re-voice speech using the user's provider or keys, or a local model. Voice similarity only with the speaker's explicit consent recorded in the project. Original track preserved. Labelled "AI dubbed".

## Numbered checkpoints
1. Audit the transcript (Whisper word timings), captions and voiceover code. Done when reused parts are listed.
2. Pipeline: transcript, translation through the routed provider (privacy class checked), TTS voice output as a new audio track, original kept. Done when a test checks the original track hash is unchanged and the new track is labelled AI dubbed in project metadata.
3. Voice-similarity option gated by a consent record in the project (speaker name, date, scope); without consent the option is disabled. Done when a test shows it cannot be enabled without the record. Preview, undo, help page, screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 3, 4, 5, 7. Protected content never sent to a cloud provider without per-use consent.

## Manager decisions
- Consent is recorded per speaker in the project; no default consent.
- Local TTS only if its licence is verified; otherwise the user's provider is required.
