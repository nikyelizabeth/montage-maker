# AI routing (per-task) — written design

**Release:** 1.8.10  
**Companion report:** `planning/reports/AI-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** drafts `520004-routing-policy` + `520005-routing-ui`; hold `5205` / `2450a10`  
**Owner task:** AI-routing (`2450a10`)

## Goal

Per-task AI routing: **task-type → local / cloud / provider / model** policy with cost and privacy review before first cloud use for that task. Extends the shipped capability matrix (`requireCapability`). **Never** a second provider registry or cloud client.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Provider registry | `src/shared/assistant/providers.ts` `createCloudProviderRegistry`, `seedBuiltinCloudProviders`, `cloudProviders`, `L7_TEXT_ONLY_CAPABILITIES` |
| Wire adapters | `src/shared/assistant/cloud.ts` `CLOUD_ADAPTERS` / `OPENAI_COMPATIBLE` / `ANTHROPIC` / `GEMINI` |
| Cloud client + refuse | `src/main/ai/cloud.ts` `CloudClient`; `CloudDeps.allowsProtected` hard refuse |
| Capabilities types | `src/shared/models.ts` `ProviderCapabilities` / `isProviderCapabilities` |
| Prefs surfaces | existing Local AI / provider settings; commands `prefs.aiProviders`, `prefs.localModels` |

## Model

```
TaskRoute = { taskId, prefer: 'local'|'cloud'|'auto', providerId?, modelId?, capsRequired, localOnly }
resolveRoute(taskId, settings, registry) -> RouteDecision | Refuse
reviewCloudFirstUse(taskId) -> additive UI before CloudClient.ask/run   // never replaces CloudClient consent
```

| Capability | Behaviour |
|---|---|
| Per-task table | Validated map; unsupported task / missing capability **refuses** (no silent failover) |
| Local-only (binding) | Task ids for **songwriting, practice, continuity, morph-cut** are `localOnly: true` (cloud never offered) |
| Network path | The **only** cloud network path is `CloudClient.ask` / `run` (existing per-send consent + Cancel default + exact text/destination). First-use review is **additive**, never a substitute |
| Route storage | Table stores **provider id + model id only** (no keys, no prompt material) |
| Caps | `requireCapability` on registry; **L7 stays text-only** unless a later reviewed expansion |

## Binding security (senior-engineer amend)

- No network or model download without user opt-in; every cloud send still goes through `CloudClient` consent.
- Keys only in sealed `cloud.bin` / OS credential storage; no bundled API keys; route table never stores secrets.
- `allowsProtected()` hard refuse for cloud while assistant may see protected content (`cloud.ts`); fail-closed tests required at AI-routing.
- Decoy / lock: **no new IPC** (`routing:*` forbidden). Ride existing CloudClient / models / assistant / ops deny paths only.
- New command ids stay in the **held AI** category (`commandMeta`); nothing new in `docs/automation/exposed-commands.json`.
- No paid services; no GPL/AGPL weights/runtimes.

## Persistence

Additive optional prefs / per-task route table only. No destructive migration. Unknown fields preserved.

## Wired (AI-routing-ui)

- **Prefs:** `ai.routing` (`RouteTable`) in profile settings, cleaned by `normalizeAi` through `validateRouteTable`; a corrupt table is dropped (= all local). No new IPC: the window saves it with the existing `patchSettings`.
- **UI:** Preferences > Advanced > "AI task routing" (`data-setting="ai-routing-panel"`, `OnlineAssistantSettings.tsx`, model in `aiRoutingUi.ts`). Local-only tasks show a "Local only" badge and no controls. Assistant chat offers On this PC / Online provider, provider, model and a "Review cost and privacy" dialog (`acceptReview`). Changing provider, model or going local resets that review.
- **Call-site:** `CloudClient.run` calls `resolveRoute` for `assistant-chat` via `CloudDeps.routeTable`. Refusals use code `routing`: route says local, no provider, unknown provider, route provider differs from the saved key (no failover), review not accepted, or protected content. Per-send consent still follows unchanged.
- **Compatibility decision:** with no `assistant-chat` entry, the explicit "Ask online" button behaves as before (consent each send); only an explicit entry is enforced.
- **Command:** `prefs.aiRouting` "AI task routing…" (held AI category, Ctrl K), opens the section.

## Modules

| Module | Verdict |
|---|---|
| `providers.ts` / `cloud.ts` / `CloudClient` | **reuse / extend** (route table only) |
| Routing helpers under `src/shared/assistant/` | **new** as needed |
| Prefs / LocalAi routing UI | **extend** existing surfaces only |
| `commands.ts` routing prefs | **register** (held; not exposed-commands) |

## Explicit non-goals

- Rebuilding AI-P greenfield registry (`5203` obsolete).
- Weakening `allowsProtected` or uploading protected media.
- Morph / songwriting / continuity / quick-action product UI (other AI-* Ids).
