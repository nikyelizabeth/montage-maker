# UIREVIEW-R14-analysis-NF6-ui — "Detect tempo" / "Key & chords" panel
Agent: claude-opus (independent reviewer; did not build R14-analysis-NF6-ui)
Result: done
Verdict: **FAIL** (0 high, 3 medium, 4 low). Fix task queued: `planning/queue/4001h1b1a-FIX-R14-analysis-NF6-ui-review.md`.

Screen: MIDI Editor → More ▾ → Sampler → picked sample in the Sample library → `MusicAnalysisPanel.tsx`.
Target: no board. Judged against docs/spec/ux-guidelines.md, the neighbouring "Find loop" row, the "help text stays out of the way" rule, the all-themes gate and PATENT-CHECKLIST section E (neutral names "Detect tempo" / "Key & chords").

## Evidence (all images Read by the reviewer)
Builder shots: `planning/app/shots/music-analysis-detected-mirage.png`, `music-analysis-corrected-mirage.png`, `music-analysis-corrected-light.png`.

New review shots (`npm run build` OK, then `hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs <theme> [dpr] [size]`, each run **15/15 passed**):
| Run | Shots (planning/app/shots/) |
| --- | --- |
| `hc` | music-analysis-detected-hc.png, -corrected-hc.png, -focus-hc.png, music-beat-overlay-hc.png |
| `gray` | …-detected-gray.png, -corrected-gray.png, -focus-gray.png |
| `pink` | …-detected-pink.png, -corrected-pink.png, -focus-pink.png |
| `studio` | …-detected-studio.png, -corrected-studio.png, -focus-studio.png |
| `hardware` | …-detected-hardware.png, -corrected-hardware.png, -focus-hardware.png |
| `mirage 1.5` (150 %) | …-detected-mirage-150.png, -corrected-mirage-150.png, -focus-mirage-150.png |
| `mirage 1 1366x768` | …-detected-mirage-100-1366x768.png, -corrected-mirage-100-1366x768.png, -focus-mirage-100-1366x768.png |

Check script changes (review shots only): optional window size as 3rd argument; the Light shot is taken only on the plain Mirage run (other runs no longer overwrite it); one extra shot with keyboard focus on a chord button.

## Difference table
| # | Element | Expected | App | Difference | Severity |
| --- | --- | --- | --- | --- | --- |
| 1 | Low-confidence chord buttons ("N" in every shot) | A control looks like a control; low confidence is shown the same way as for tempo/key (muted "uncertain" chip), ux-guidelines: one visual language per state | `kind="ghost"` button with no border/background: "N" reads as a stray letter, not a clickable segment; low confidence is signalled only by a missing border, a different signal from the "uncertain NN %" chip used two rows above | look-alike: ghost = plain text; inconsistent low-confidence signal | **medium** |
| 2 | "N" chord label | Plain-language label (honest, understandable UI) | "N" for "no chord" with no visible explanation (tooltip only gives the time range) | cryptic label | **medium** (grouped with #1 in the fix) |
| 3 | Grouping / headings | Heading "Key & chords" above both the key picker and the chord row; label style consistent with field labels | Key picker sits under the beat editor, *above* its "Key & chords:" heading, so it looks like part of the beat section; "Detect tempo:" / "Key & chords:" are small inline labels with colons while every other label is a field label without colon | wrong grouping order + inconsistent label style | **medium** |
| 4 | Tempo text casing | Same unit spelling in row and panel | row "120 BPM", panel "120.03 bpm" | casing differs | low |
| 5 | "Analyse" after a result | No control that does nothing | stays enabled when a stored result exists; pressing it returns the same result (manager decision: label stays "Analyse") | visible no-op | low (keep label; disable while a stored result is shown, or give a tooltip "Already analysed") |
| 6 | "uncertain NN %" chip | Shown in evidence | never visible in any shot (synthetic file is confident: 74 % / 94 % / 100 %); covered only by the jsdom test | evidence gap | low |
| 7 | Help access | "?" InfoTip on the panel (help-text rule) | none; builder listed it as possible polish | missing "?" | low |

Pre-existing, not counted against this panel (existing More ▾ container): the popover covers the left of the menu row and the project title (top-left, y≈5); the popover body has a horizontal scrollbar caused by the sampler zone table (`CAPTION.muted` / `TR sampler-zone-0` ≈1190 px wide, harness `wide` output) — worth a separate container task, not part of this fix.

## Theme / scale review
| Theme / scale | Chips readable | Picked chord | Disabled (Reset, Undo beat edit, Make bar start, Delete beat) | Focus ring | Verdict |
| --- | --- | --- | --- | --- | --- |
| Mirage | yes (ok-green %, pink "corrected") | accent fill, white text | dim but legible | — | ok |
| Light | yes | accent fill | legible | — | ok |
| High contrast | yes | accent fill | legible | double pink ring on "Am", clearly visible; tooltip opens on focus | ok |
| Gray | yes | accent fill | legible | double pink ring visible (focus shot read) | ok |
| Pink / Studio / Hardware | yes (corrected shots read) | accent fill | legible | focus shots taken, not read by me (same ring token as HC/Gray) | ok |
| 150 % | yes, no clipping; tempo row wraps cleanly (corrected shot read) | ok | ok | focus shot not read | ok |
| 1366×768 | same layout as 1280×800, nothing clipped horizontally (corrected shot read) | ok | ok | focus shot not read | ok |

## UX table (owner philosophy 2026-11-08)
| Aspect | Finding | Verdict |
| --- | --- | --- |
| Discoverability | Only inside More ▾ → Sampler → pick a sample; Ctrl K "Detect tempo and Key & chords" exists but is registered only while a sample is picked. Acceptable for a per-sample Secondary tool; the import also analyses in the background, so the result appears without action. | ok |
| Label clarity | Feature names are the neutral ones from PATENT-CHECKLIST E ("Detect tempo", "Key & chords") — keep them. But "Detect tempo:" is used as a value label in front of a number, which reads like a command; "N" is cryptic (#2). | needs fix (#2, #3) |
| Priority tier | Secondary (contextual, per sample) — correct; no Primary-surface clutter. | ok |
| Chord row needs scroll inside More ▾ | Agree with the builder: the popover's max height is an existing-container limit already affecting Find loop and Tags; the chord row is reachable by scroll at 1280×800, 1366×768 and 150 %. Not a defect of this panel. | agree (accepted) |
| Ghost chord buttons vs real buttons | Ghost buttons look like text (#1). Use the normal button for every segment and mark low confidence with the same muted signal as tempo/key. | needs fix |
| Small window (1366×768) | Fits horizontally; vertical scroll inside the popover as above. | ok |
| Keyboard / focus order | DOM order Analyse → Reset → Halve → Double → Tempo field → Set tempo → beat tools → Key → chords → chord picker; chords are a `role="group"` with `aria-pressed`. Focus ring visible in every theme. Order follows the visual order; but Key comes before its heading (#3). | ok after #3 |
| Help text | No paragraphs; only tooltips and chips. "?" InfoTip missing (#7). | ok (low) |
| Honest UI | All controls act; "Analyse" on a stored result is a visible no-op (#5). | low |
| Tokens / components | Shared Button, Badge, Select, TextField; no raw colours seen in any theme. | ok |
| Menu row | Present on the screen (covered on the left by the pre-existing popover only while it is open). | ok |

## Decision
FAIL on findings #1–#3 (medium). One fix task queued; per the review-loop cap no second UIREVIEW follows unless a blocking/major defect remains after the fix (the fix builder re-shoots and compares).

## Commits
- (this commit) report, check-script review options, review shots, fix task, STATE/log.
