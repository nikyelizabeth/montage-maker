# UIREVIEW-CE-clip-normalize

Agent: Claude
Verdict: **PASS** (0 high, 0 medium, 4 low)
Result: done

Screen: Video clip inspector, "Masking, sound and crop" (Normalize loudness + Noise gate). No concept board exists, so I judged against ux-guidelines, shared tokens, CURRENT-RULES UI rules and discoverability.

## Evidence read
- Shots read: `planning/app/shots/ce-clip-normalize-{mirage,light,hc}-1366x768.png`.
- Code read on branch `lane-b` (commit 6e5246ba6 has not reached develop yet): `ClipInspector.tsx` `LoudnessGateFields` (lines 657-770), `src/shared/commands.ts:390-391`.
- Not run: no new shots were taken, and the three required shots exist.

## CURRENT-RULES UI checks
| Rule | Result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | Present in all 3 shots |
| "Music Video" naming | Tab reads Video / Music / Music Video |
| Shared tokens and components | `Button`, native select/checkbox/range inside the existing `inspector-fieldset`, no raw colours seen |
| Themes (Mirage, Light, HC) | Text, checkbox, slider and focus accents are readable in all three |
| Discoverability (Ctrl K) | `clip.normalizeLoudness` "Normalize clip loudness" and `clip.toggleGate` "Clip noise gate on/off" are registered in the shared command registry (Edit category, `selection:clip` needs) |
| Honest UI | Title text says "offline preview and export" and "the file is not rewritten". Trim clears the stored measurement. |
| Priority tier | Sits in the same group as the clip's own volume and EQ (Secondary, inspector). This is appropriate. |

## Difference table
| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| "Normalize loudness" button | Single-line label, aligned with the select | Wraps to two lines in a 1366x768 properties column, button grows taller than the select | Cosmetic cramping | low |
| "Noise gate" checkbox row | Left-aligned with "Normalize to" label column | Checkbox and label are centred in the row, off the left label column | Alignment inconsistent with neighbouring rows | low |
| Attack / Release / Hold sliders and measured readout | Visible in evidence | Shots end at the Threshold slider; the scroll box cuts off the rest. "Last measured X LUFS" is never shown | Evidence gap: states unverified by shot (code shows them) | low |
| Hold in preview | UI states the preview limitation | Report says preview ignores hold, but the UI label only says "offline preview and export" | Honest-UI nuance; the preview differs slightly from export | low |

MISSING: none against a board (there is none). The gate sliders have no numeric entry and no reset-to-default control. That matches the other sliders in this inspector, so I did not raise it.

## Follow-ups
No high or medium differences, so no fix task and no follow-up review. Manager writes SIGNOFF. The four low items are candidates for the visual polish queue-hold batch: button wrap, gate row alignment, a shot with the gate expanded and a measured readout, and a preview-hold note.

## Commands
- Read of the 3 PNGs and `git show` / `git grep` on `lane-b` (read-only). No tests were run (review task, no product code touched).
