# DAW visual identity (DAW-UI-polish-b cp4)

## Decision
The music workspace has one identity (Mirage) and two optional surface styles, chosen in Settings > Appearance > Music surfaces:

| Style | transport | arrangement | mixer / lower / inspector |
|---|---|---|---|
| Mirage (default) | panel-2 | bg | panel |
| Studio Dark | panel | bg | panel-2 |
| Hardware | panel-2 | panel | bg |

## Rules
- Tokens only. Each style re-maps `--surface-transport/-arrange/-mixer/-lower/-inspector` to existing palette tokens (`--bg`, `--panel`, `--panel-2`) in `styles.css` under `:root[data-daw='...']`. No new colours, so both themes and every accent follow.
- Stored as `appearance.daw` (`studio` | `hardware`; absent = Mirage), cleaned by `cleanAppearance`, per profile, neutral before sign-in. Applied as `data-daw` on `<html>` by `renderer/src/appearance.ts`.
- Only colours change. No control is hidden or moved; shortcuts, project data and the video workspace are untouched. Preview and export never read these tokens.
- `test/dawSurfaces.test.ts` checks, per style and theme: palette-token-only values, WCAG AA for text and muted text on every level, and three distinct levels for transport, arrangement and mixer.

## Not in this step
Counter display (OFL font, off-switch) is a separate follow-up.
