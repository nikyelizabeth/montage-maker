# Task (DRAFT - Lane A refresh required)

Status: draft
Id: LT2-PQ3
Release: 1.8.27
Lane: A
Model: haiku
Size: medium
Owns: src/renderer/src/components/lighting/, src/renderer/src/i18n/, docs/design-system/, planning/reports/UI-FEATURE-INVENTORY.md; task report and STATE; affected help/tutorial and module contract only
Must-not-touch: stable checkout/data; runner/release scripts; unrelated modules; queues unless activated PLAN explicitly owns them
Tests: npm run typecheck; targeted tests bound during checkpoint 1; npm test and npm run build before final commit; docs:map/check after source or contract changes; applicable native/RT/app checks via planning/hw.ps1; qa:ui for UI
Depends: LT2-VIZ, LT2-CTRL, LT2-RDM
Output: validated commit SHA(s), Agent report and real verification evidence

## Goal and acceptance
Complete PQ-3 localization/accessibility and studio organization using shared controls/tokens and command/toolbar/menu/panel/inspector registries; preserve feature inventory.

## Numbered checkpoints (split work exceeding 1-3h)
1. Audit current implementation and contracts, reuse delivered prerequisites, tighten Owns to exact files/symbols and bind actual existing test commands. Done when requirements, dependency evidence, fixtures and measurable limits are written; absent prerequisites are reported as waiting rather than replaced by a second engine.
2. Complete PQ-3 localization/accessibility and studio organization using shared controls/tokens and command/toolbar/menu/panel/inspector registries; preserve feature inventory. Done when: qa:ui and real harness show all lighting features reachable by Ctrl K/keyboard, readable localized strings/RTL, focus/error/loading states, themes/high contrast, 100/125/150/200% scales and responsive sizes; windows/popups inside workArea on each taskbar edge.
3. Validate and document this bounded slice. Done when the listed checks actually run with quoted output, required real app screenshots/help/tutorials and cross-platform status are recorded, applicable independent review is resolved, map is fresh, and verified changes are committed. For runner-only release, this means recording actual automatic results, not implementing product code.

## Binding execution rules
Draft only; Lane A activation refreshes exact symbols, existing commands, versions and dependencies before implementation. Read CURRENT-RULES, docs/MAP.md and touched module contracts. Owns lists are bounded candidate areas, not approval to modify unrelated symbols. Reuse PW-8/ST-3, shared project operations/undo, clock, colour pipeline and existing output adapters; no new process/engine, production migration or security policy authorized. Obtain applicable independent design/security review before risky implementation and QA review at stage end.

Hardware output is OFF until explicitly enabled per interface. Rehearsal/preview emits no hardware output. Every path obeys global blackout/panic, move-in-black and dimmer limits; configurable hold/fade safe look is capability-tested. Restart/reconnect never silently arms. Host software alone cannot guarantee a post-crash fade on incapable receivers: state limitations truthfully and test receiver/watchdog behavior. All output tests use local virtual receivers, serial emulators or sniffers; real hardware only with explicit enable and via planning/hw.ps1 lock. Never block audio RT on IPC/disk/locks or lighting evaluation. Video-only projects never start the audio service.

Use current encrypted per-profile storage, atomic recovery and unknown-field preservation; no protected plaintext in shared caches/logs/temp. Imported archives/data are untrusted and bounded. Verify every library, protocol implementation, fixture dataset, mesh and SDK licence from official sources before selection; record in docs/DEPENDENCIES.md. No GPL/AGPL product code without owner-reviewed agreement; LGPL only dynamic/replaceable with obligations. No purchase. Blocked feature is DEFERRED with retained interface and a DEFERRED-FEATURES.md row (reason/unblock/owner decision), never silently dropped.

UI uses shared components/tokens, registries and feature inventory; common gestures/shortcuts/undo, i18n/logical CSS, accessibility, themes/scales and taskbar-safe workArea. Ship current help, real inspected app-harness screenshots and truthful tutorial for each new journey at its feature checkpoint; PQ4 verifies completeness rather than postponing feature docs.

Windows/macOS/Linux build and relevant loopback/harness evidence must distinguish tested from untested. Preserve passing journeys and never quarantine safety/security/encryption/recovery/parity tests. Regenerate/check docs:map after source/contract changes. No claimed pass without command output.

## Commit rule
After relevant validation, update STATE and commit each focused verified checkpoint on develop with subject ending (Agent); full npm test and npm run build before final task commit, native checks if applicable. Record Agent, actual output/counts/failures, screenshots, review findings, deferrals and SHA(s) in task report; no manual release. Split oversized checkpoints before REVIEW/QA without losing scope.
