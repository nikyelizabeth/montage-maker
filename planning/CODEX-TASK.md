## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) FIX-MIX-v3-names-fader-trim-review
Done: 1 (M1 trim label), 2 (M2 narrow strips), 3 (DESIGN-DECISIONS + report, harness paused), 4 (re-review already queued as queue/2160a01b-UIREVIEW-MIX-v3-names-fader-trim-b.md; no duplicate written)
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-MIX-v3-names-fader-trim-review
Release: mixer-v3
Lane: A
Size: small
Depends: UIREVIEW-MIX-v3-names-fader-trim
Owns: src/renderer/src/components/music/Mixer.tsx, src/renderer/src/components/music/mixer.css, test/mixerV3Strip.test.tsx, planning/design/DESIGN-DECISIONS.md, planning/reports/FIX-MIX-v3-names-fader-trim-review.md, planning/queue-hold/2160a01b-UIREVIEW-MIX-v3-names-fader-trim-fix.md
Must-not-touch: native/, src/shared/ (no command or model changes), test/ui/baselines, planning/reports/fidelity/SIGNOFF.md
Tests: typecheck; node --import ./test/ts-hooks.mjs --test test/mixerV3Strip.test.tsx; before the final commit the AGENT-PROMPT rule 8 UI gate set (test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts); full npm test once (CSS change, manager rule 2026-11-10 00:50)

# Goal
Fix the two medium findings of planning/reports/UIREVIEW-MIX-v3-names-fader-trim.md on the Mixer strip face. Targets: MixerV3.png, MixerV3-light.png, MixerV3-compact.png.

## Checkpoints
1. **M1 Trim chip label.** The input-trim chip (`StripInputRow` â†’ `ValueEntry testId="mixer-trim-value"`) shows a visible label so it can't be mistaken for the fader volume. Display text is `Trim -6.0` (board dock style, no "dB"). The click-to-type input still accepts `-6`, `+3` and `-6 dB` (the `defaultValue` strip must handle the new prefix). aria-label/title stay.
   Done when: test/mixerV3Strip.test.tsx asserts the Kick trim chip text is `Trim -6.0` and that typing `+3` applies `inputTrimDb: 3` (one command).
2. **M2 Compact (narrow) strips.** In `.mixer.narrow` (1366x768 compact) the trim/Ã˜ row is not drawn. Trim stays reachable through the strip menu's drag knob. Ã˜ is added back to the strip menu's routing block, **only in narrow mode**, so there is still exactly one Ã˜ per strip at any width. State is never hidden: when trim â‰  0 or polarity is inverted, the meta row shows a small mark (`Ã˜` and/or `T`, titled "Input trim -6.0 dB" / "Polarity inverted"). Wide strips keep the face row unchanged.
   Done when: a jsdom test renders the mixer narrow and asserts there is no `mixer-input-row` in strips, exactly one `mixer-invert` per audio/group strip (inside the strip menu), and the meta mark on an inverted / trimmed strip; the wide test still passes.
3. Record both decisions in planning/design/DESIGN-DECISIONS.md. Write planning/reports/FIX-MIX-v3-names-fader-trim-review.md with a difference table for M1/M2 (element | board | app | fixed) and real test output. If NO-APP-HARNESS is gone, take the Mixer shots (Mirage 1920 wide, Light, compact 1366x768) and compare them with the three boards. Otherwise write "harness paused".
4. Write planning/queue-hold/2160a01b-UIREVIEW-MIX-v3-names-fader-trim-fix.md (copy the structure of the parent UIREVIEW task: Kind uireview, Model opus, Depends FIX-MIX-v3-names-fader-trim-review, Owns its own report + planning/reports/fidelity/ review images). Re-review only; review-loop cap reached, so no further FIX task, and anything left goes to queue-hold polish.

## Manager decisions (already made by the reviewer)
- The trim label reads "Trim -6.0", matching the board's dock chip, rather than an icon.
- Compact moves trim/Ã˜ off the face instead of shrinking them: a 64 px strip can't fit a readable trim chip plus Ã˜. The face row's purpose (visible state) is kept by the meta mark.
- Low items L1-L6 of the review need no change (L5 note line is MIX-v3.1-nav-pin).

## Clip content must stay visible (owner 2026-11-23 02:52)
Mixer-only task; it doesn't touch clip rendering. Never remove thumbnails/waveforms/note/step previews.
