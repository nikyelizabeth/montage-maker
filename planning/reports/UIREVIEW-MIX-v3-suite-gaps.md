# UIREVIEW-MIX-v3-suite-gaps — independent UI review

Agent: claude-opus (did not build this slice)
Result: done
Verdict: **PASS**. No high or medium differences. 6 lows for the manager.

## What I looked at
- Boards (Read as images): `planning/designs/concept/MixerV3.png`, `MixerV3-light.png`, `MixerV3-compact.png`.
- App shots: **none exist**. The harness is paused (planning/NO-APP-HARNESS, rule 10), and the parent report says it took no shots. I judged from the code in commit d961489c7 (Mixer.tsx `StripMeta`/`TrackStrip`, mixer.css `.mx-meta*`, mixerCustomize.tsx `MixerMoreMenu`/`resetClipsWithNote`, routingGraphModel.ts `directFeederCount`, trackMeters.ts `resetAllStripClips`, commands.ts `music.mixerResetClips`) and the parent's test output. I did not run any tests (review only).
- Inventory spot checks for the "(not re-verified)" rows: 166 master strip on the right (`mx-master` section, Mixer.tsx:912) confirmed; 542 arm vs selected (arm is its own `selected` toggle `mixer-arm`, Mixer.tsx:350, separate from `.mx-strip.selected`) confirmed; 543 input monitor exists as `rec-monitor` in RecordInputs.tsx:256 (the Record inputs panel, **not** a per-strip button as the board's M/S/R row might suggest; the board has no per-strip monitor either, so the row stands).

## Difference table
| Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|
| Header More ▾ › Reset clip indicators | More ▾ top right; the menu contents are not drawn | Shared `Button` inside the existing `DetailsMenu`; status note beside More ▾ (`role=status`) | Addition inside an overflow menu, so the header does not grow. Right tier (Advanced). | none |
| `music.mixerResetClips` | n/a | Registered, held, Tools, no shortcut; Ctrl K finds it once it is released | ok | none |
| Feeder count ←N on group/return strips | Meta row shows `⠿ num ■ tag` only; no count | `←N` tag after the type tag, using `.mx-meta-tag` + tabular nums; ←0 uses `--muted` | Addition not on the board (Suite 537). Tokens only, so it should be theme-safe. | low (L1, L2) |
| Meta row overflow on narrow strips | Compact board: the meta row is already full at ~64 px (`⠿ 10 ■ M`) | `.mx-meta` is `overflow:hidden`, no wrap; ←N sits **before** frozen/Ø/T, group badges and the pin mark | On a narrow bus that also has VCA/group badges or is pinned, ←N can push the badges and the pin mark out of view (clipped, not wrapped). Pin is still shown by `.mx-strip.pinned`. Same row limit the folders-groups review called low. Not seen, harness paused. | low (L1) |
| ←N meaning | n/a | Glyph-only; explained only by a `title` tooltip on a non-focusable span; screen readers get a hidden line "<name>: N tracks feed it" | Sighted keyboard users cannot reach the explanation; the bare arrow is terse. | low (L2) |
| Docked mixer | n/a | `.mixer.docked .mx-meta {display:none}` hides ←N; the hidden reader line stays | Consistent with the other meta marks when docked. | none |
| Code comment on `feederText` | n/a | Says it is used for "the strip's accessible name"; the report says the aria-label was left unchanged on purpose | Stale comment, no user effect. | low (L3) |
| Reset when nothing clipped | n/a | Always enabled; note "Clip indicators and peak holds reset" | Fine (it still clears peak holds). | none |
| Clip content (rule 11) | n/a | Mixer only; no timeline clips touched | Not affected. | none |
| Themes / 1366 / 125–200 % scale | Mirage, Light, compact boards | Not seen (no shots) | Unverified. | low (L4) |
| Inventory 181–190 (automation) | n/a | Marked "Other slice" (timeline) | Agree: these belong to the timeline/keyframe slices. | none |
| Deferred rows (163/164/177/512/517/521/523/524/526/529/534/549/741/742/752/760/770 …) | n/a | queue-hold/2160a15b, not drawn | Agree: they need an engine or a Phase-2 system. Faking them would break the rules. | none |

## UX check
- Duplicate controls: none. Reset-all is a new action; per-strip clip click stays as before. One command = one registry entry.
- Priority tier: Reset clip indicators = Advanced (More ▾) — right. ←N = passive info in the meta row — right tier, and no new on-screen control.
- Labels: "Reset clip indicators" is clear. "←N" is terse (L2).
- Command registry: yes (`music.mixerResetClips`, held).
- Clutter: one small tag on bus/return strips only; tracks are unchanged.
- 1366×768: risk only in the narrow meta row (L1); unverified.
- Keyboard/focus: the menu item is a shared `Button` (focusable). The ←N tooltip cannot be reached by keyboard (L2).

## MISSING (with reason)
- App screenshots in all themes and scales: harness paused (rule 10), so this is not a blocker.
- Everything in queue-hold/2160a15b: needs engine or Phase-2 work and is not faked (correct).

## Lows for the manager (no fix task: nothing high or medium)
- L1: ←N is placed before badges/pin in an `overflow:hidden` meta row and can clip them on narrow, badged bus strips. Possible fix: put ←N after the badges, or drop it below a width threshold (it is in the hidden reader line anyway).
- L2: the meaning of ←N is only in a hover tooltip. Possible fix: make the count part of the existing strip menu/Highlight text, or add a help "?" entry.
- L3: stale comment on `feederText` (Mixer.tsx, near line 449).
- L4: themes, 1366 and scale unverified until the harness returns; add to the visual polish v5 pass.
- L5: inventory row 543 says "input monitor button" on the strip. It actually lives in Record inputs (RecordInputs.tsx `rec-monitor`). The wording is off, but the coverage is real.
- L6: the inventory marks several rows "Partial Dup". 2160a15b checkpoint 2 lists the remainders for 161/162, 176, 376, 533 and 535. It does **not** name **169** (linked-stereo pair bracket) or **178** (muted-path style), even though the report marks both "→ Defer". The manager should add them to 2160a15b when it is re-queued.

Commits: see git log (UIREVIEW-MIX-v3-suite-gaps).
Harness paused.
