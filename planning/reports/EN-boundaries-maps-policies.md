Task: EN-boundaries-maps-policies
Result: done
Creator journeys: unchanged; engineering tooling only. No workflow regression in full JS suite.
Changes: actual module contracts and generated map; Babel AST boundary/direction/cycle WARN checker; deterministic map generation/check; CI freshness and fixture checks; API stability, optional unrestricted entitlements, operation capabilities and adaptive process-resource contracts; CLAUDE/AGENTS read-first rules. Native RT README retained and extended. No runtime product/engine behavior changes.
Commits: e3b42ef Engineering scaffolding: module boundaries, codebase map, policies (Codex)
Checks: typecheck passed; build passed (log codex-en-boundaries-build.log); full npm test: tests2193, pass2192, fail0, skipped1, duration39975.9205ms (codex-en-boundaries-tests.log). New fixture tests3/3: import forms/UI inversion/cycles/WARN, comments/query resolution, map drift/CRLF/check-only behavior. docs:map:check passed. lint:boundaries measured943 files,2 warnings,7 cyclic components,0 unresolved. git diff --check passed.
Codex decision: existing TypeScript7 package lacks old compiler API; use already-installed locked Babel parser7.29.12 as explicit exact dev dependency. Offline lock-only install failed ENOTCACHED without changing packages; updated only root manifest/lock reference to existing exact package, no download/install. Native includes and dynamic alias resolution remain reviewed limits; type-only cycles are visible, not misreported as runtime crashes. CI configured but not run remotely. All areas stay WARN; map drift blocks CI. Entitlements absent means unrestricted feature policy, never bypass security.
In-app checks: none (tooling/contracts only).
Next: maintainability governance docs3412o.
