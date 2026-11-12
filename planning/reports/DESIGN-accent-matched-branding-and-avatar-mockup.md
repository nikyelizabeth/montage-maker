# DESIGN-accent-matched-branding-and-avatar-mockup

**Agent:** cursor  
**Lane:** C (planning/docs only — no builds, npm test, qa:ui, native, or GPU)  
**Date:** 2026-11-10  
**Result:** done  
**Commits:** `fda6ec37` + `c07babe5` + `2b8f73cb`

## Journey status
N/A (design/mockup only; no product UI change).

## What / why
Owner asked for design-only mockups + spec for (1) accent-matched in-app brand tint and (2) profile pictures including an optional new-profile step — before any 1.6.10 product code.

## Deliverables
| Path | Role |
|---|---|
| `planning/mockups/accent-branding/SPEC.md` | Colour derivation (OKLCH hue-shift), contrast, HC solid, storage |
| `planning/mockups/accent-branding/01-appearance-settings.html` | Match option + Brand colours + live bar; login stays default |
| `planning/mockups/accent-branding/02-brand-matrix.html` | 4 accents × Mirage/Light + fallbacks + HC |
| `planning/mockups/accent-branding/03-profile-picture-picker.html` | Colour / library / PC / frame / crop / reset |
| `planning/mockups/accent-branding/04-new-profile-avatar-step.html` | Optional skippable setup; empty sources hidden |
| `planning/mockups/accent-branding/SIGNOFF.md` | Manager checklist (HTML review; PNG optional later) |
| `planning/mockups/accent-branding/proposed-BUILD-accent-matched-branding-avatar.md` | Build-task draft for manager placement |
| `planning/mockups/accent-branding/INDEX.md` | Board index |
| `planning/mockups/accent-branding/mockup.css`, `derive.js` | Shared mockup chrome + portable derive preview |

## File sizes (evidence)
```
    5164 01-appearance-settings.html
    4198 02-brand-matrix.html
    9474 03-profile-picture-picker.html
    6041 04-new-profile-avatar-step.html
    5205 derive.js
    1214 INDEX.md
    5915 mockup.css
    3371 proposed-BUILD-accent-matched-branding-avatar.md
    2129 SIGNOFF.md
    9599 SPEC.md
```

## Codex decisions
1. **Owns vs proposed-tasks path:** Owns is only `planning/mockups/accent-branding/` + `planning/reports`. Draft build task lives under the mockups folder; manager copies into `planning/replan/proposed-tasks/` (same pattern note as Lane C Owns strictness).
2. **Preset match default OFF; custom ON** — matches owner “default ON for custom accents”.
3. **Reuse existing avatar cap** (24 KB / 128) — no security policy change.
4. **HSL in mockup `derive.js`** as portable stand-in; product build uses OKLCH per SPEC.
5. **SIGNOFF on HTML boards** — Lane C forbids GPU/harness PNG; manager may PASS design from live HTML; PNG follow-up optional after build.
6. **Depends 3509:** treated satisfied by existing Appearance theme/accent (`src/shared/appearance.ts`, help Appearance) — not a missing queue blocker.

## Tests
None (design). Lane C docs-only.

## Follow-ups
- Manager: review `SIGNOFF.md`, set verdict.
- Manager: copy `proposed-BUILD-accent-matched-branding-avatar.md` → `planning/replan/proposed-tasks/` when scheduling 1.6.10.
- Build lane: queue UIREVIEW after implementation per template.

## Dirty tree on entry (not committed)
Large unrelated dirty set under `planning/` (shots, queue deletes, CURRENT-RULES, other reports, `src/`, …) present at session start. Per CURRENT-RULES: listed in CODEX-LOG-C; **not** included in commits. Only Owns + this report + CODEX-TASK-C / CODEX-LOG-C updates committed.

## Deviations
Build-task file path is under Owns mockups folder rather than `planning/replan/proposed-tasks/` (Owns restriction). Content is complete for manager placement.
