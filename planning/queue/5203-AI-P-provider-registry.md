# Task

Status: queued
Id: AI-P-provider-registry
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/shared/ai/, src/main/ai/, src/renderer/src/components/ (AI settings panel only), test/ai*.test.ts, docs/help/ (AI pages)
Must-not-touch: stable checkout/data, runner infrastructure, project file format, assistant operation schema (owned by AI-A)
Tests: npm run typecheck; test/ai-provider*.test.ts (new); existing assistant and keyring tests; full npm test and npm run build before the release's last commit
Depends: PQ8-dependency-refresh
Output: validated commit SHA(s), test output, help page path, screenshots

## Goal
Multi-provider AI registry (CSV row AI-P; 1.6.13 provider foundation, 1.8.10 routing). Adapters for OpenAI-format, Anthropic-format, Gemini, local and custom endpoints; capability discovery; BYOK keys in OS credential storage; local-only mode.

## Numbered checkpoints
1. Audit existing AI code (src/main/ai, src/shared/ai*.ts, assistant, localAiControlsUi.ts, the keyring module) and docs/spec/2026-11-01-ai-enhance-notes.md. Done when the list of reused parts and missing parts is in the report.
2. Registry with adapters (interface only plus one adapter per format), capability discovery per provider (text, vision, audio, max context), keys read and written only through the existing OS credential storage. Local-only mode disables every network adapter. Done when a test shows a key never appears in project files, logs, caches or IPC payloads except the keyring call, and local-only mode makes no network call.
3. Settings UI (shared components, privacy disclosure per provider, no bundled key), help page docs/help/ai, DEPENDENCIES entries for any SDK. Done when typecheck and the new test file pass and the screenshot of the settings panel is inspected.

## Binding
planning/replan/1.8.10-common-rules.md, especially rules 3 and 7. Security-sensitive: keys never leave the keyring except in an adapter request header over TLS.

## Manager decisions
- Provider SDKs only with permissive licences (MIT, BSD, Apache). No provider account is created and no key is bundled.
- Local-only mode is the default for protected content.
