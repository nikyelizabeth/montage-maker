# Ownership map (folders → roles)

Adopted 2026-11-09 (ARCH-ui-layering-and-ownership). Purpose: task `Owns:` lines, lanes and reviewers follow this map, the way CODEOWNERS works in a team. Roles are hats an agent wears for a task, not people. Layer rules: `docs/ARCHITECTURE-UI.md`.

## Roles
| Role | Owns (may edit as primary owner) | Reviews / must be consulted for | Lane |
|---|---|---|---|
| **Design system** | `src/renderer/src/ui/**`, `src/shared/designTokens.ts`, `docs/design-system/**`, `docs/help/design-system/**`, `test/uiLibrary.test.ts`, `test/designTokens.test.ts`, `test/a11yKeyboard.test.tsx`, `test/timelineElements.test.tsx`, `test/timelineLogic.test.ts`, `test/playheadScrub.test.tsx` | any new control, token or visual state; any change to `ui/index.ts` exports | A |
| **Feature UI** (per area: Video, Music, Music Video, Library, Browser, Player, Home/Onboarding, Settings/Security UI) | `src/renderer/src/components/**` (Music: `components/music/**`), `src/renderer/src/help/**`, `src/renderer/src/styles.css` (its own selectors), `src/renderer/src/*App.tsx` (shell, shared by all feature owners: smallest change, one owner per task) | board fidelity (`planning/designs/concept/**`), help pages for its screens | A |
| **State / services** | `src/renderer/src/store/**`, `src/renderer/src/navigation/**`, `src/renderer/src/{selection,inspectorBus,scrollMemory,useShortcuts,appearance,util}.ts`, `src/shared/**` (contracts, registries such as `commands.ts`, `workspacePreset.ts`), `src/preload/**` | new IPC channel (also Platform/native + security review), project format / saved layout / shortcut format (gate G4) | A |
| **Platform / native** | `src/main/**`, `native/**`, `src/renderer/src/preview/**`, `src/renderer/src/text/**`, `src/renderer/src/hover/**`, `src/renderer/src/thumbQueue.ts`, `electron.vite.config.*`, `package.json` scripts | encryption, keyring, protected media, recording, real-time audio, render/preview parity (senior-engineer review for new architecture) | A (native-only engine work may run in lane B) |
| **QA / UI review** | `test/**` (except the design-system tests above), `planning/app/checks/**`, `test/ui/baselines/**` (only with a signed, explained UI change), `planning/reports/**`, `docs/FLAKY.md` | every UI task gets a UIREVIEW task; QA-* gates | B for tests-only/harness, A for baseline rows tied to a UI change |
| **Release** | `scripts/**` (build, dist, docs map, boundaries), `.github/**`, `docs/CODEC-LICENSING.md`, `docs/DEPENDENCIES.md` | release gates (`release-auto.ps1` is runner-only and never edited by agents) | A |

## Rules
1. A task's `Owns:` lists paths from ONE primary role where possible. If it must cross roles, name the second role and add its reviewer (e.g. Feature UI task that needs a new `ui/` control: Design system adds it first, same task allowed when small).
2. Lane B takes only QA/UI review, Release (docs/CI), and native-only Platform work, never `src/renderer/**` (CURRENT-RULES "Lane B").
3. Cross-layer imports follow `docs/ARCHITECTURE-UI.md`; `npm run lint:boundaries` enforces them with a shrink-only allowlist (`scripts/ui-layers-allowlist.json`). Shrinking it is welcome in any task that touches the file; growing it is never allowed.
4. Security-sensitive paths (`src/main/ipcGuard.ts`, keyring/crypto/protected-media modules, `src/preload/**`) always need the Platform/native role plus a Sonnet review per CURRENT-RULES section 3, whatever the primary role.
5. Unclassified renderer files fail the lint: when adding a new top-level renderer folder, add it to the classifier in `scripts/check-boundaries.mjs` and to this map in the same commit.
