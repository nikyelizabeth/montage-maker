# GradeSpec colour model (1.6.19)

Status: **contract + COLOUR-K5 bake wired.** Preview applies the same CPU bake as export `lut3d`. Existing look filters (`FilterName` / `ffLook`) are unchanged and stay separate from grades.

**Order vs HDR:** source HDR → tonemap to SDR → **grade (lut3d)** → creative looks (`ffLook`) → optional user LUT (COLOUR-K6) → output tags.

Types: `src/shared/colour/gradeSpec.ts`, StageColour readers in `src/shared/colour/stageColour.ts`, VOR stubs in `src/shared/vor/gradeOps.ts`, project helpers in `src/shared/montage/gradeSerialize.ts`. HDR metadata stays in `src/shared/color.ts` / `src/main/hdr.ts`.

## Working edit space (manager decision)

| Concern | 1.6.19 choice |
|---|---|
| SDR grade authoring | Display-referred Rec.709/sRGB (`GradeSpec.workingSpace: 'display-srgb'`; VOR `colourSpace: 'display-rgb8'`) |
| SA3 linear-light compositing | Still the long-term target; **not** adopted for grades here (no G-GPU) |
| Image Studio deep colour | Deferred; this contract does not block a later `workingSpace` |
| OCIO / ACES (PW-2) | Deferred 1.6.21+ |

## GradeSpec

Versioned (`GRADE_SPEC_VERSION = 1`) nondestructive adjustments:

`exposure`, `contrast`, `highlights`, `shadows`, `whites`, `blacks`, `temperature`, `tint`, `saturation`, `vibrance`.

Identity = all zeros. Hostile JSON cleans to identity. Serialization omits identity so old projects stay field-free until the user grades. J2K internal `.cube` writers are **not** user grades.

## StageColour

SA3 `StageColour` now has readers (`defaultStageColour`, `sdrDisplayStageColour`, `cleanStageColour`, `readStageColour`). Defaults for edit/preview match the 1.6.19 display-referred SDR path. `HDR_PREVIEW_ALLOWED` stays false.

## VOR

`grade.adjust` is declared with `colourSpace: 'display-rgb8'` and a CPU identity stub (`applyGradeRgba8IdentityOnly`). It is **not** in `OPERATIONS` until COLOUR-K5 adds parity fixtures. Existing `look.*` ops remain `display-rgb8`.

## Related

[Colour policy (SA3)](2026-11-05-colour-policy.md) · [VOR](2026-11-05-visual-operation-registry.md) · [HDR plan](2026-11-01-hdr-plan.md)
