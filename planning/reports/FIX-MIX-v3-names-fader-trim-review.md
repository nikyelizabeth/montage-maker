# FIX-MIX-v3-names-fader-trim-review

Agent: claude-opus
Result: done
Journey status: Music Studio mix journey unchanged (no stage regressed); Mixer strip face only.

## What / why
Fixes the two medium findings of planning/reports/UIREVIEW-MIX-v3-names-fader-trim.md (boards MixerV3.png, MixerV3-light.png, MixerV3-compact.png).

- **M1 trim chip label** (`StripInputRow` in src/renderer/src/components/music/Mixer.tsx): the face chip now reads `Trim -6.0` (board dock style, no "dB"), so it can't be mistaken for the fader volume. `ValueEntry`'s type-in box strips the `Trim ` prefix and ` dB` suffix, so the box holds `-6.0`. `onApply` also strips a typed leading "Trim", so `-6`, `+3`, `-6 dB` and `Trim -6` are all accepted. aria-label and title are unchanged.
- **M2 compact strips**: when `narrow` (or `docked`) is set, the trim/Ø face row is not drawn. The one Ø (new `InvertButton`, also used by the wide face row) moves into the strip menu's routing block (`RoutingControls` `invert` prop; on folded strips it sits directly in the strip menu). Trim stays reachable through the strip menu's drag knob (`mixer-trim`). `StripMeta` shows `Ø` (title "Polarity inverted") and/or `T` (title "Input trim -6.0 dB") when the state is set, so it is never hidden. Wide strips are unchanged. CSS: `.mx-meta-input` (accent, mixer.css).

Codex decision (claude-opus): the docked mixer (MainV3) has never drawn the face row, so it had **no** Ø at all. It now follows the narrow rule (strip-menu Ø + meta marks). This is the safe option because it restores a control without adding a duplicate. It is recorded in planning/design/DESIGN-DECISIONS.md.

Touched modules: renderer music Mixer (Mixer.tsx, mixer.css), test/mixerV3Strip.test.tsx, planning/design/DESIGN-DECISIONS.md. No change to commands, the model or src/shared.

## Difference table (M1 / M2)
| element | board | app (before) | app (now) | fixed |
|---|---|---|---|---|
| M1 trim chip text | dock chip "Trim -6.0" | "-6.0 dB" (reads like the fader dB) | "Trim -6.0" | fixed |
| M1 type-in | — | box "-6.0" | box "-6.0"; `+3` → inputTrimDb 3, one undo step | fixed |
| M2 compact trim/Ø row | MixerV3-compact: no trim/Ø on the face | trim chip + Ø squeezed onto a 64 px strip | no face row on narrow strips | fixed |
| M2 compact Ø reachability | Advanced tier | face only | strip menu routing block (narrow/docked only), one per strip | fixed |
| M2 compact state visibility | — | — | meta row `T` / `Ø` marks with titles | fixed |
| Wide strips | MixerV3.png / -light | trim chip + Ø on face | unchanged apart from the M1 label | — |

App shots: **harness paused** (planning/NO-APP-HARNESS exists). The evidence is the code plus jsdom tests.

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit` finished with no errors.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3Strip.test.tsx`: tests 7, pass 7, fail 0. New: "M1: typing into the trim chip ... applies one setTrack command" and "M2: narrow strips draw no trim/Ø face row; one Ø per strip in the strip menu; meta marks keep the state visible". The wide input-row test still passes and now asserts `Trim -6.0`.
- UI gate set (AGENT-PROMPT rule 8: qaUi, shortcutSnapshot, automation*, uiSecurity*): tests 113, pass 113, fail 0.
- Full `npm test` (exit 0): `ℹ tests 7495`, `ℹ pass 7483`, `ℹ fail 0`, `ℹ skipped 12`.
- `npm run build`: the electron-vite build finished; main, preload and renderer each report `✓ built`.

## Follow-ups
- The re-review is already queued as `planning/queue/2160a01b-UIREVIEW-MIX-v3-names-fader-trim-b.md` (Depends: this task). Checkpoint 4's `planning/queue-hold/2160a01b-UIREVIEW-MIX-v3-names-fader-trim-fix.md` was therefore **not** written, to avoid a duplicate re-review. The review-loop cap is reached, so there will be no further FIX round.
- Low items L1–L6 need no change (manager decision).
