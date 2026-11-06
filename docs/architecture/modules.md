# Module boundaries and adoption

The actual top-level areas are `src/shared` (pure core/contracts), `src/main` (platform/security/data/media/audio/AI adapters), `src/preload` (minimal IPC bridge), `src/renderer` (studio UI/preview), `native/audio-service` (JUCE real-time engine), `scripts` (build tools) and `test` (verification). Read their README contracts and [generated map](../MAP.md) before changes. Subareas such as data/render/media/audio/AI remain explicit services within main; this task does not perform a package restructure or claim physical package isolation is complete.

Dependency direction is core ← adapters/security/services ← studios. Core imports only core and pure libraries; no Node/Electron/React. Services/engine code never imports UI/preload. Renderer uses guarded bridge/shared contracts, not main/native implementations. Preload exposes typed least-authority IPC and imports no service implementation. Runtime product code never depends on tests/tools. Main rechecks permissions even when a UI command is disabled. No studio bypasses project-state, security or media-access authority.

`npm run lint:boundaries` statically parses TypeScript/JavaScript imports, exports, import types, literal require/dynamic imports and import-equals with the already installed Babel parser, now declared directly. Relative imports including known bundler query suffixes resolve into the inventory; external package aliases are not a full package-policy proof. Nonliteral product imports need manual review. Strongly connected components include type-only cycles deliberately; a component is not a count of all distinct cycles. C++ includes and runtime-computed resolution require native/module review, not a false claim of exhaustive enforcement.

## Initial baseline and per-area plan

All areas start in **WARN** mode; findings never fail the build. Parser/filesystem/configuration failures still fail the checker. Initial measured run before query resolution: 942 TS/JS files, 2 direction/platform warnings, 7 cyclic components, 3 unresolved query imports. The final baseline below supersedes this first diagnostic run. No mass refactor or quarantine is authorized.

Final task baseline: **943 TS/JS files, 2 direction/platform warnings, 7 cyclic components, 0 unresolved relative imports**. The two warnings are the verified-runtime nonliteral import in main/index/ortRuntime.ts and the declaration-only preload type dependency in renderer/src/env.d.ts. Both remain visible pending narrow review; neither is silently excluded. Cyclic components include type-only edges and are not proof of seven runtime initialization failures.

- Core: separate type-only cycles from runtime cycles; preserve public model compatibility. Promote forbidden-dependency checks after the relevant subarea is clean and reviewed.
- Services: review the intentional local verified-runtime dynamic import; resolve runtime cycles in bounded debt tasks without weakening media protection/recovery.
- Bridge/UI: review the declaration-only preload type bridge separately from forbidden runtime implementation imports; resolve UI cycles with behavior-preservation tests.
- Native audio: retain the existing real-time review/allocation guards; native include/dependency checks need their own measured integration before enforcement.
- Tools/tests: keep fixtures isolated and deterministic, runtime imports one-way, generated artifacts current.

Promotions to error require a recorded clean baseline, narrow documented exceptions with owner/purpose/retirement, fixture tests and CI evidence. Until then WARN is explicit. No automatic promotion or speculative restructuring. The architecture-contracts CI workflow runs the WARN checker plus a **blocking** deterministic map freshness check. Full release QA remains separate.

The map inventory normalizes line endings, excludes build/vendor output and symlinks, hashes inventoried source/contracts and groups entry areas. It is a navigational contract index, not a generated claim that every internal symbol is public.
