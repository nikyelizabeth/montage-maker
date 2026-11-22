# Task

Status: queued
Id: MS4-songwriting-helpers
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/shared/music/ (suggestion generators), src/main/ai/, src/renderer/src/components/music/ (suggestion panel only), test/songwriting*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, RT audio thread, sampler/synth voices
Tests: npm run typecheck; test/songwriting*.test.ts (new); existing music MIDI tests; full npm test and npm run build before the release's last commit
Depends: AI-P-provider-registry, AI-A-project-operations
Output: validated commit SHA(s), test output, suggestion panel screenshot

## Goal
AI songwriting helpers (MS-4, ADDENDUM-MUSIC-PLUS): chord progression, melody, bass line and drum pattern suggestions as editable MIDI clips, key and tempo aware, from a local model or the chosen provider, licence-checked.

## Numbered checkpoints
1. Audit the MIDI clip model and the existing key and tempo data. Done when reused types are named.
2. Deterministic suggestion generator (key-aware chord set, rhythm templates) as the default, optional model through the provider router. Each suggestion becomes an editable MIDI clip via the AI-A operation path. Done when a test checks every generated note is in the key scale and tempo grid.
3. Preview, undo, help page, screenshot inspected.

## Binding
planning/replan/1.8.10-common-rules.md, rules 4, 7, 9. AI output is editable MIDI only.

## Manager decisions
- Deterministic generator is the default; a provider is optional and off by default.
