# AI-routing-ui

Agent: Claude
Result: done (harness paused: no app screenshots)

## What
Wired `src/shared/assistant/routing.ts` into prefs, Preferences UI, a held command and the CloudClient call-site.

1. **Prefs:** `ai.routing` (`RouteTable`, additive, optional) in `src/shared/ai.ts`; `normalizeAi` cleans it with `validateRouteTable`; corrupt table is dropped (all local). No new IPC: saved with the existing `patchSettings`; `cloud:setEnabled` already spreads `s.ai`, so routing survives.
2. **UI:** Preferences > Advanced > "AI task routing" (`OnlineAssistantSettings.tsx` routing section, model in new `aiRoutingUi.ts`). Local-only tasks show a "Local only" badge and no controls. Assistant chat: On this PC / Online provider, provider, model, "Review cost and privacy" dialog (`acceptReview`). Provider/model change or switching to local resets the review. Shared `Select`/`TextField`/`Badge`/`Button`/`Dialog`/`Notice` only.
3. **Command:** `prefs.aiRouting` "AI task routing…" (AI category = held, not in exposed-commands.json), opens `ai-routing-panel`.
4. **Call-site:** `CloudClient.run` -> `routeRefusal()` -> `resolveRoute` for `assistant-chat` (new optional `CloudDeps.routeTable`, wired in `main/index.ts`). New refusal code `routing`. Refuses: route says local, no/unknown provider, protected, saved key provider != routed provider (no failover), review not accepted. Per-send consent is untouched and still asked after.

Touched modules: shared/ai, shared/assistant/{cloud,cloudUi}, shared/commands, main/ai/cloud, main/index (one dep line), renderer OnlineAssistantSettings/PreferencesDialog/App (props), aiRoutingUi. Docs: spec/ai-routing.md, ui-command-map, MAP regenerated. Fixtures: shortcut-snapshot, ui-feature-inventory.

## Decision
With **no** `assistant-chat` entry, the explicit "Ask online" button behaves as before (compat; the default-local rule would otherwise break existing users). Only an explicit entry is enforced. routing.ts untouched.

## Tests (real output)
- typecheck: clean.
- `test/aiRouting.test.ts aiRoutingUi.test.ts cloud.test.ts cloudUi.test.ts`: 58 pass, 0 fail (new: persistence round-trip + corrupt fallback, UI model, review reset, held command, 4 refusal cases with 0 fetch/0 consent, reviewed route still consents).
- qaUi set (AGENT-PROMPT 8): 113 pass, 0 fail.
- Full suite (dot reporter): first run failed `commands.test.ts` command map, `uiReachability.test.ts` inventory (both fixed: map row + `npm run ui:inventory`), and `timecodeSyncSettings` loopback test, which passed on rerun in isolation (48/48 with commands/uiReachability/shortcutSnapshot) = load flake, unrelated. I did not re-run the whole suite after the fixes.
- `npm run build`: ok.
- `restore-baselines`: 110 test/ui baselines rewritten by the full run were restored to HEAD.

## UI checklist (touched section)
Keyboard: native selects/buttons/inputs; labels on every control; no text <12px added; hint text moved to the Notice; reduced motion unaffected; unfinished providers not offered; cloud option disabled until online AI is on. Theme/scale screenshots: harness paused, not done.

## Follow-ups
- App-harness screenshots of the routing section in all themes when the harness resumes.
- Other tasks (songwriting etc.) are local-only by binding decision; no cloud wiring for them.
