# UIREVIEW-MIX-v3-sections-eq-gate — independent UI review

Agent: claude-opus
Result: done
Verdict: **FAIL** (0 high / 1 medium / 5 low). One fix task queued in hold: `planning/queue-hold/2160a02a-FIX-MIX-v3-sections-eq-gate-review.md`.

## Evidence
- Boards read as images: `planning/designs/concept/MixerV3.png` (standard, "beginner collapse"), `MixerV3-inspector.png` (expanded strips), `MixerV3-compact.png` (1366, sections collapsed).
- App shots: **none**. The harness is paused (planning/NO-APP-HARNESS) and the builder's report lists no shots. This review is judged from code and tests. Pixel checks are open (see Manager follow-ups).
- Code read: `src/renderer/src/components/music/stripSections.tsx` (all), `stripSectionsModel.ts` (all), `Mixer.tsx` 700-770 (TrackStrip) and 835-864 (MasterStrip), `mixer.css` 315-346, `stripExtraMetersView.tsx` (GATE row).
- Tests (real output): `node --import ./test/ts-hooks.mjs --test test/mixerV3Sections.test.tsx test/mixerStripSections.test.ts` gave tests 15, pass 15, fail 0.

## Difference table
| # | Element | Board | App (code) | Difference | Severity |
|---|---|---|---|---|---|
| M1 | Master EQ **BYP** | MixerV3 / -compact: Master shows EQ + BYP over its mini curve | `MasterStrip` renders `<StripEqSection target="@master" … />` with **no `onWhy`**. The click handler is `if (cmd) onWhy?.(musicCommand(cmd))`. Optional-call short-circuit means `musicCommand` is never evaluated when `onWhy` is undefined. | Master BYP is enabled (master has an EQ, `locked={false}`) but clicking it **does nothing**. There is no error, no undo step and no feedback. The `'@master'` target itself is valid (`mixerSnapshot.ts` uses it for `setInserts`). No test clicks Master BYP. | **medium** (a visible, enabled control that silently does nothing, on the board's showcase strip) |
| L1 | Standard default | MixerV3.png "beginner collapse": every track strip shows INPUT / INSERTS ▸, EQ BYP ▸, SENDS ▸ collapsed | Standard defaults: inserts + sends open, EQ closed (`sectionDefault`) | Default differs from the board. The builder recorded this as a Codex decision: don't hide working inserts from existing users. The collapsed cap shows a count, the choice is remembered, and Ctrl K can collapse all sections. This is a flexible-tier choice, recorded in DESIGN-DECISIONS. | low |
| L2 | Master in compact | -compact: Master sections open while strips are closed | One console-wide state, so Master follows the strips | Recorded deviation (keeps faders aligned). | low |
| L3 | Collapsed cap count chip | Board caps show only the label + chevron | A closed cap also shows a small count box | Small addition that shows hidden content (good). At 64 px it competes with "INPUT / INSERTS" wrapping; check in pixels. | low |
| L4 | Master GATE tooltip | n/a | `MasterExtraMeters` always passes `has: false`, so the title reads "No gate insert on this strip" even when the master has a gate | Wrong reason text. It should say there is no live master gate reading yet. | low (fold into the FIX) |
| L5 | Mini EQ at 64 px | Compact board: Master only (wide) | SVG `width:100%` with `preserveAspectRatio="none"`: on a narrow strip the band dots become ellipses | Only when a user expands EQ on compact strips. Cosmetic. | low |

Matches (no difference): caps on every strip + Master with ▸/▾ and `aria-expanded` on the shared `Button`. EQ cap row carries BYP on every strip, and BYP is disabled with a reason for no EQ or a locked strip. Strip BYP is one `setInserts` (one undo step, tested). The mini curve uses the engine shapes, one token-coloured dot per active band, and the aria-label lists the bands. A curve click opens that insert's editor. GATE row under GR shows "—" with no gate or no reading (nothing invented). The three commands are registered, held, and have no default keys (tested). The docked mixer is unchanged.

## UX check
- Duplicate controls: none new. BYP is one control per strip, and `music.mixerEqBypass` is the same action through the registry.
- Priority tier: section caps are Primary and their contents are Secondary (collapsible). This fits the tier model.
- Labels: "Input / inserts", "EQ", "Sends", "BYP", "GATE" all match the board.
- Command registry: Expand / Collapse / EQ bypass are in `commands.ts` and reachable from Ctrl K.
- 1366x768 / focus / themes: not checkable without the harness (open).
- Clip-content rule: not affected (mixer only).

## MISSING
- App screenshots in every theme at 1366x768 (harness paused). This is not a FAIL reason and it carries over.

## Follow-ups
- FIX (queue-hold): `2160a02a-FIX-MIX-v3-sections-eq-gate-review.md` covers M1 (+ L4). It requires re-review `2160a02b-UIREVIEW-MIX-v3-sections-eq-gate-fix.md`. Review-loop cap: this review → one FIX → one re-review.
- Manager follow-ups when the harness returns: shoot the Mix page standard + compact in every theme at 1366x768. Check L3 (count chip at 64 px), L5, focus rings on the caps and BYP, and the bypassed (dashed, muted) curve's contrast in Light/High contrast.

## Manager: SIGNOFF
Not yet. Sign off after the FIX and re-review.
