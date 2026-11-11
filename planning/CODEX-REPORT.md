# CODEX-REPORT: PERF-export-shared-compose-deliverables

Agent: claude-opus
Result: done

Journey status: no journey stage changes (nothing user-visible can request several versions yet; follow-up 3514nbb). Today's export path unchanged when no versions are passed.

Built the shared-compose engine (ADR-004 decision 2): `src/main/sharedOutputs.ts` (split=N + per-output filter/encoder; one output = today's args), `render.ts` `sharedComposeArgs` + `BatchHooks.versions/onVersion/onShared/freeMemMB` (single-scene, CPU encoder, memory guard 60 % free; else/after failure one after another), planner helpers `groupDeliverables`, `sharedStrategy`, `sharedMemMB`/`shareFits`, `variantSize`/`variantFilter`, `ExportStrategy` 'shared' ("Made together").

Tests: renderSharedPlan 6/6, renderSharedCompose 3/3 (4 versions decoded video+audio identical to separate exports), typecheck ok, full npm test 3773 tests / 3770 pass / 0 fail / 3 skipped, build ok, MAP regenerated. Re-measure with product args (16-panel 1080p 10 s): shared 3855 ms / 31.45 CPU-s / 1694 MB vs separate 5908 ms / 44.32 CPU-s / 1108 MB (−35 % wall, −29 % CPU), all bit-identical.

Full report: planning/reports/PERF-export-shared-compose-deliverables.md. Follow-ups: planning/queue/3514nbb-UX-export-several-versions.md, 3514nbb1-UIREVIEW-UX-export-several-versions.md.
