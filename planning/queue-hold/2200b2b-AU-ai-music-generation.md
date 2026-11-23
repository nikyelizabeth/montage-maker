# Task

Status: queued
Id: AU-ai-music-generation
Release: 1.8.5b
Lane: A
Model: sonnet
Agents: claude
Size: large
Depends: AU-ai-music, a verified provider manifest
Owns: src/shared/aiMusic/; src/main/aiMusic*.ts; src/renderer AI music panel; test/aiMusic*.test.ts; docs/DEPENDENCIES.md; planning/reports/AU-ai-music-generation.md
Must-not-touch: purchasing/accounts; GPL/AGPL models; exposed-commands.json; stable checkout/data; protected media upload without per-use consent

# Goal
Once a local model/provider has dated official evidence (permissive licence + commercial output grant, no purchase), add its manifest to `AI_MUSIC_PROVIDERS` and ship generation.

# Checkpoints
1. Manifest + DEPENDENCIES licence lines. Done when `aiMusicFeatureVisible` is true in a test and gate tests pass.
2. Opt-in download/generate in main (keys sealed, `canStartAiMusicNetwork`), preview, import as ordinary audio clip with `AiMusicProvenance` label, one undo. Done when tests pass.
3. Panel hidden when gate fails; help page; harness check; full npm test + build; UIREVIEW.

# Manager decisions
- Gate and consent rules already shipped in AU-ai-music; do not weaken them.
