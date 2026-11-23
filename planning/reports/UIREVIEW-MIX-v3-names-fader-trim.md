# UIREVIEW-MIX-v3-names-fader-trim — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high / 2 medium / 6 low) → fix task `planning/queue-hold/2160a01a-FIX-MIX-v3-names-fader-trim-review.md`

## Evidence used
- Boards (Read as images): `planning/designs/concept/MixerV3.png`, `MixerV3-light.png`, `MixerV3-compact.png`; board notes `MixerV3-NOTES.md` (rows 13, 101, 102, 125).
- App shots: **none exist**. planning/NO-APP-HARNESS is present (harness paused, AGENT-PROMPT rule 10), and the builder's report says no shots were taken. So this review is judged from code and tests:
  - `src/renderer/src/components/music/Mixer.tsx`: `ValueEntry` (110-140), `StripMeta` (395-409), `StripName` (414-467), `StripInputRow` (619-644), `TrackStrip` (646-740, fine tag line 722)
  - `src/renderer/src/components/music/mixer.css` 298-315
  - `test/mixerV3Strip.test.tsx` (input row assertions lines 65-73)
- Not checked: theme rendering, 1366x768 fit and focus rings as pixels (no shots possible). These carry over to the re-review once the harness is back.

## Difference table
| # | Element | Board | App (code) | Difference | Severity |
|---|---------|-------|------------|------------|----------|
| M1 | Input trim chip on strip face | No trim on the strip. Trim sits in Recording/inspector fields (NOTES row 101); the dock's Advanced box has a labelled "Trim -6.0" | `ValueEntry` text is only `-6.0 dB` (test line 66 asserts exactly `'-6.0 dB'`). The word "Trim" is only in aria-label/title | **Unclear label.** The strip now shows two bare dB values: input trim at the top and volume under the fader. A user can't tell the top one is input gain without hovering. The builder report says the chip reads "Trim ±x.x dB", but the code doesn't do that | medium |
| M2 | Trim/Ø row cost at 1366x768 (compact) | Compact board: 64 px strips, no input row; the fader area already starts at about y=520 of 768, which is tight | `StripInputRow` adds a min-height 20 px row on every strip (empty on instrument strips, to keep alignment), plus a 14 px `mx-meta` row. Narrow mode keeps both. In a 64 px strip, "-6.0 dB" plus the Ø button need ellipsis (css line 310) | About 34 px more height before the fader on the 1366x768 layout. The board was already near the limit there, so meters and faders get shorter or the strip scrolls. A trim chip cut to "-6.…" in narrow strips can't be read. Wrong tier for compact: on the board trim/Ø are inspector/Advanced | medium |
| L1 | Fine tag | "-4.4 dB fine" inside one boxed value chip | `mx-fine-tag` is a separate muted span beside the chip, hidden in narrow | Placement only. Behaviour matches | low |
| L2 | Status-bar hint "Fine: Alt-drag" | Alt | Fine = Ctrl/Cmd (Alt = apply to selection) | Recorded deviation (DESIGN-DECISIONS). Acceptable. The status-bar text, if built, must say Ctrl | low |
| L3 | Type tags in the meta row | V on vocal strips, M on Bass/Guitar/synths, D on drums | Audio strips have no tag; G/R/M/D only by track type | The board's V (vocal) has no model field. The difference is honest, so no change needed | low |
| L4 | Drag handle ⠿ in the head | shown | omitted | Strip reordering by drag isn't built, so leaving the handle out is correct (no dead control) | low |
| L5 | Note line under the name ("Lead verse", "DI + amp") | shown | not built | MISSING. Deferred to slice MIX-v3.1-nav-pin by the parent task | low |
| L6 | Lock button in the M/S/R row | M S R only | M S R + lock | Existing feature, kept (never remove a feature to match a board) | low |

Matches (no difference): track number + icon square + pin in the head; bold centred name wrapping to 2 lines ("Vox double" on the compact board wraps exactly like the CSS clamp); value chip under the fader with click-to-type; double-click reset = one undo (tested); Frozen chip kept + ❄ mark; Ø moved out of the strip menu (one control per command); new commands `music.mixerResetFaders` / `music.mixerInvertPolarity` are registered in `src/shared/commands.ts` and held (HELD_ID).

## UX check
- Duplicate controls: Ø is now only on the face (good). Trim has a numeric chip on the face and a drag knob in the strip menu. That is the same `setTrack inputTrimDb` field, reached two ways, which is acceptable.
- Priority tier: trim/Ø moved from Advanced (board) to Primary (strip face). The task asked for this on wide strips, so it is fine there. On compact it is wrong (M2).
- Labels: M1.
- Command registry: OK (both new commands registered, held, no shortcut).
- Clutter: M2 (compact).
- Keyboard/focus: name is role=button with Enter/Space/F2; trim chip and Ø are buttons; the meta row is aria-hidden with its facts repeated in the title/aria. OK from code. Focus rings can't be verified without shots.
- Clip content rule (AGENT-PROMPT 11): not affected (mixer only).

## Follow-ups
- `planning/queue-hold/2160a01a-FIX-MIX-v3-names-fader-trim-review.md` (M1, M2; requires re-review 2160a01b). Review-loop cap: this is the one UIREVIEW → one FIX → one re-review.
- Low items L1-L6: no action required (L5 is already planned in MIX-v3.1-nav-pin).

## Manager: SIGNOFF
Not requested: the verdict is FAIL. SIGNOFF comes after 2160a01b passes.
