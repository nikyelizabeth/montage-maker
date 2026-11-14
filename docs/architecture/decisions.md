# Design decisions index

Pointers only — open the linked doc for full text. Prefer the newest owner/manager decision when two conflict; product docs under `docs/` win over planning notes when they disagree on shipped behaviour.

## Manager decisions (`planning/MANAGER-DECISIONS/`)

| Doc | Topic |
|---|---|
| [`G1-studio-framework.md`](../../planning/MANAGER-DECISIONS/G1-studio-framework.md) | Studio framework contracts; G4 saved-format / layout gates |
| [`BUILTIN-FX-FORMAT.md`](../../planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md) | Built-in FX format v2; **Gate G4** append-only insert type ids |

## ADRs (`planning/adr/`)

| Doc | Topic |
|---|---|
| [`ADR-001-studio-framework-contracts.md`](../../planning/adr/ADR-001-studio-framework-contracts.md) | Shared studio contracts |
| [`ADR-002-platform-boundaries.md`](../../planning/adr/ADR-002-platform-boundaries.md) | Platform / process boundaries |
| [`ADR-003-montage-audio-engine.md`](../../planning/adr/ADR-003-montage-audio-engine.md) | Audio engine direction |
| [`ADR-004-render-graph.md`](../../planning/adr/ADR-004-render-graph.md) | Render graph |

## Spec / engine ADRs (`docs/spec/`)

| Doc | Topic |
|---|---|
| [`2026-11-01-phase-d-decisions.md`](../spec/2026-11-01-phase-d-decisions.md) | Phase D product decisions (D5/D7/D10/D11/D12) |
| [`2026-11-04-daw-engine-adr.md`](../spec/2026-11-04-daw-engine-adr.md) | DAW engine ADR (protocol, RT, offline) |
| [`2026-11-05-plugin-host-design.md`](../spec/2026-11-05-plugin-host-design.md) | Separate plugin-host process (design) |
| [`ux-guidelines.md`](../spec/ux-guidelines.md) | UX guidelines for new UI |

Also see dated DAW/MIDI/instrument specs under `docs/spec/2026-11-06-*.md` when touching those modules.

## Roadmap decisions (`planning/roadmap/`)

| Doc | Topic |
|---|---|
| [`DECISION-2026-11-06-licensing-split.md`](../../planning/roadmap/DECISION-2026-11-06-licensing-split.md) | Proprietary product vs GPL/LGPL policy |
| [`DECISION-2026-11-06-midi-lock-option-A.md`](../../planning/roadmap/DECISION-2026-11-06-midi-lock-option-A.md) | MIDI lock option |
| [`DECISION-2026-11-07-visual-design-standard.md`](../../planning/roadmap/DECISION-2026-11-07-visual-design-standard.md) | Visual design standard |
| [`DECISIONS-2026-11-04.txt`](../../planning/roadmap/DECISIONS-2026-11-04.txt) | Early November decision dump |

Owner replan packs (direction, not day-to-day code): `planning/replan/OWNER-DECISIONS-2026-11-09.md`, `…-REVISED.md`, `…-SPEED.md`.

## Design / UI decisions

| Doc | Topic |
|---|---|
| [`planning/design/DESIGN-DECISIONS.md`](../../planning/design/DESIGN-DECISIONS.md) | Flexible UI placement / grouping decisions agents may make |
| [`docs/ARCHITECTURE-UI.md`](../ARCHITECTURE-UI.md) | Renderer layer ownership (adopted) |
| [`docs/architecture/modules.md`](modules.md) | Boundary lint adoption |
| [`docs/architecture/build-vs-assemble.md`](build-vs-assemble.md) | Assemble vs replace engines |
| [`docs/architecture/capabilities.md`](capabilities.md) | Operation capabilities (PL-1) |
| [`docs/architecture/entitlements-contract.md`](entitlements-contract.md) | Optional entitlements |
| [`docs/architecture/resource-reporting.md`](resource-reporting.md) | Resource budgets (PL-2) |

## Legal / distribution

| Doc | Topic |
|---|---|
| [`planning/legal/ASIO-STATUS.md`](../../planning/legal/ASIO-STATUS.md) | ASIO agreement status; publish blocked without EXECUTED |
| [`planning/legal/PUBLIC-DISTRIBUTION.md`](../../planning/legal/PUBLIC-DISTRIBUTION.md) | Public release hold |
| [`planning/legal/PATENT-CHECKLIST.md`](../../planning/legal/PATENT-CHECKLIST.md) | Patent-safe forms for copied features |
| [`docs/CODEC-LICENSING.md`](../CODEC-LICENSING.md) | FFmpeg / codec inventory |
| [`docs/DEPENDENCIES.md`](../DEPENDENCIES.md) | Dependency licences |
| [`docs/SECURITY.md`](../SECURITY.md) | Security invariants |
| [`docs/UPDATES-DATA-AND-SECURITY.md`](../UPDATES-DATA-AND-SECURITY.md) | Update/data safety |

## CURRENT-RULES highlights (binding agent rules)

Full text: [`planning/CURRENT-RULES.md`](../../planning/CURRENT-RULES.md). High-signal architecture rules:

1. **Stable 1.2.0 / Stable data paths untouchable**; only `release-auto.ps1` publishes.
2. **No new process/engine/security policy** without owner gate; roadmap features inside existing architecture need no owner stop.
3. **RT audio thread** never waits on IPC/disk/locks/renderer; no alloc/locks in callback.
4. **Protected media** never plaintext disk/shared cache; keys never to plugin host.
5. **Video-only** never starts the audio service; music features behind `musicStudio` until real.
6. **Private Browsing** wording only (never another browser's term for it — see test/browserPrivate.test.ts); hidden profiles never listed.
7. **ASIO-off** for publish until `ASIO-EXECUTED`; **FFmpeg public-safe** for release builds.
8. **UI**: shared registries + design system; `qa:ui` PR matrix is a release gate when required; help + screenshots for user-visible features.
9. **Hardware** via `planning/hw.ps1`; soaks on QUIET PC.
10. **Lane C**: planning/docs only — no builds/tests/native/GPU.

## How to add a decision

- Manager/owner gate → file under `planning/MANAGER-DECISIONS/` or `planning/roadmap/` / `planning/adr/` as appropriate; link it here in a follow-up docs task.
- Shipped behaviour changes also update the relevant `docs/spec/` or SECURITY/CODEC docs — do not leave planning as the only record.
