# Export Normal + Advanced mockups (3511b)

**Task:** UX-export-normal-and-advanced · **Spec:** [planning/design/EXPORT-DIALOG.md](../../design/EXPORT-DIALOG.md) · **SIGNOFF:** [SIGNOFF.md](./SIGNOFF.md)

Open each HTML file in a desktop browser. The bar at the top switches theme (all 7), size (1280×800 / 1920×1080), studio (Video / Music / Music Video) and state. PNG capture was refused in the agent session; the build task (3511c) shoots the real app in every theme.

| Board | File | What to review |
|---|---|---|
| Normal view | [01-normal.html](./01-normal.html) | goal cards per studio, quick picks, Where/Size/Quality, summary + Why this?, Custom settings chip + Reset, goal not verified on this PC, still checking, keyboard focus |
| Advanced view | [02-advanced.html](./02-advanced.html) | left section list (Music: sound sections only), each section's controls, not-built controls in dashed boxes (hidden in the app), technical summary |

Board data mirrors `src/shared/exportGoals.ts` (goal catalogue, studio order, wording), which is tested in `test/exportGoals.test.ts`.
