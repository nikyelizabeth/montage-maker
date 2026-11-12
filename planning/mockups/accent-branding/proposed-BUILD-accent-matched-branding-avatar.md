# Task (PROPOSED — not queued; manager copies to planning/replan/proposed-tasks/)

Status: proposed
Model: sonnet
Agents: claude
Id: BUILD-accent-matched-branding-avatar
Release: 1.6.10
Lane: A
Size: medium
Depends: DESIGN-accent-matched-branding-and-avatar-mockup (manager SIGNOFF); existing Appearance accent (prefs theme / 3509 lineage); profile avatar contract (`checkAvatar`)
Owns: src/shared/appearance.ts, src/shared/designTokens.ts (brand derive helper only if needed), src/renderer appearance/BrandMark/AI button wiring, profile settings + new-profile wizard UI, tests for derive + avatar downscale, docs/help/settings/appearance.md (+ profile help), planning/reports
Must-not-touch: login/sign-in brand treatment; logo master / installer / taskbar icon assets; export/preview colour paths; hidden-profile avatar rule; raising avatar byte/side limits without security review
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/appearance.test.ts test/themeContrast.test.ts (+ new deriveBrandGradient tests); profile avatar tests; harness: Appearance match toggle live update; new-profile skip vs save (protected profile)

# Goal
Implement accent-matched in-app branding and profile-picture flows per `planning/mockups/accent-branding/SPEC.md` and signed-off HTML boards.

## Checkpoints
1. **Derive helper** — pure `deriveBrandGradient(accentHex, skin, highContrast)` per SPEC §4 (OKLCH preferred); graphite/low-chroma/very-dark/very-light → default; HC → solid. Done when: unit tests cover presets + customs + fallbacks + every skin + HC; no login path calls it for brand tokens.
2. **Appearance wiring** — `matchBrandToAccent?: boolean`; UI label “Match logo and AI button to accent”; default ON when saving custom accent; “Brand colours” clears option; live `--brand-a/--brand-b` on post-unlock windows; mark SVG + MIRAGE wordmark + AI button consume tokens; login unchanged. Done when: harness screenshots Appearance + studio bar for 2 accents × Mirage/Light; login shot still default brand.
3. **Profile picture picker** — colour/initials, library, PC file, project frame; circle crop zoom/position; downscale to existing `checkAvatar` (≤24 KB, ≤128); remove/reset; protected media → avatar copy only while unlocked. Done when: unit + harness; no upload; encrypted profile stores via existing registry avatar field.
4. **New-profile step** — optional “Add a profile picture”; hide empty library/project sources; Skip keeps initials; changeable later. Done when: tests for with-picture, skip, protected profile.
5. **Help + inventory** — Appearance + profile help pages; UI-FEATURE-INVENTORY row; all-themes spot check for brand tint contrast. Done when: help committed; UIREVIEW follow-up queued per template.

## Manager decisions (from design)
1. Preset accents: match option defaults OFF; custom: defaults ON.
2. Keep avatar 24 KB / 128 contract.
3. Exports, splash, installer, taskbar icon, login: always default brand.
4. Hidden profiles: no avatar (unchanged).

## Platform fit
- Reuses: Appearance settings, BrandMark/Wordmark, AI button tokens, `checkAvatar` / `setAvatar`, profile wizard.
- Registers: Appearance field + profile commands if needed (Ctrl K).
- Specialised: none.
- New shared pattern?: brand derive helper in `src/shared` (yes — small pure util).
