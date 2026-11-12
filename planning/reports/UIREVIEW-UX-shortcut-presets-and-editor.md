# UIREVIEW-UX-shortcut-presets-and-editor

Agent: claude
Result: done
Verdict: **FAIL (medium findings, one fix round)**

Reviewed: `planning/app/shots/ux-shortcut-editor-mirage-1440x900.png`, `ux-shortcut-editor-light-1440x900.png`, builder report, and `lane-b:src/renderer/src/components/ShortcutsDialog.tsx` (code exists only on lane-b, not yet merged into develop). No product code changed. I did not re-shoot; I read both shots and the builder report only. The 1366 width and the keyboard/focus path were not evidenced by any shot or check, so they are listed as unverified below.

## Difference table (no concept board; reviewed against UQ-3, shared Dialog/tokens, owner help-text rule 2026-11-08 02:29)
| Element | Expected | App | Difference | Severity |
| --- | --- | --- | --- | --- |
| Footer hint line | No explanation paragraphs in the working UI; hints sit behind a small "?" popover or tooltip | A permanent 2-sentence line, "Presets rename layouts only (neutral names). Changes stay on this profile. Import refuses maps with conflicts." | Violates the "help text stays out of the way" owner rule | medium |
| Footer wording | Plain, accurate | "Presets rename layouts only" is unclear. A preset changes the key bindings; it does not rename anything. "(neutral names)" is a builder-internal note, not user information | Misleading label | medium |
| Section headers (FILE / TOOLS / SECURITY) | Consistent spacing above each group | FILE has space above it; TOOLS and SECURITY sit tight against the previous row (TOOLS directly under Rename...) | Uneven grouping rhythm, so groups read as one list | low |
| Set / Reset columns | Stable column positions | Reset appears only on changed rows and shifts Set left (row "Show bookmarks bar") | Set button jumps between rows | low |
| Row actions | Accessible per-row names | Every row shows a bare "Set" | Visible label does not say which command it sets; confirm `aria-label` per row | low |
| Conflict messaging | Clear, close to the field | Not shown in either shot; only the unit test and a "UI note" are cited | Cannot be judged from evidence | unverified |
| Light theme | Readable, visible focus | Readable; Close has a focus ring in both themes | OK | none |
| Other themes (Studio, Hardware, Gray, Pink, High contrast) | All-themes gate: shoot every theme | Only Mirage and Light shot | Gate not met for this screen | medium |
| Preset select / search | Shared controls | Native select + SearchField | OK, but the native select looks different from the shared Select if one exists | low |
| Export / Import / Close | Clear footer actions | Present, Close is primary | OK | none |

## Usability table
| Check | Result |
| --- | --- |
| Duplicate controls | None found; one shortcuts dialog, one registry |
| Registry / Ctrl K access | The top bar says "every command is also in Ctrl K". Not confirmed that "Keyboard shortcuts" itself is a registry command with a shortcut |
| Clutter | Dense but acceptable; the footer line is the only clutter |
| 1366x768 usability | Not evidenced. The dialog is size L and shows about 9 rows at 900 px high, so 768 px will show fewer |
| Keyboard / focus | Close is focused on open. Tab order and a "press new key" capture state are not evidenced |
| Conflict clarity | Not evidenced (see table) |

## Fix task
`planning/queue-b/3554b1a-FIX-UX-shortcut-presets-and-editor-review.md` queued (Lane B, Owns = ShortcutsDialog + its harness). The follow-up review `3554b1b-UIREVIEW-UX-shortcut-presets-and-editor.md` is required after it (this is the only fix round under the review-loop cap).

## Not done
- No re-shoot, because the code is not on develop.
- The builder's follow-ups `3554b1` (this review) and `3554ba-UX-shortcut-keymap-settings-persist` are not in planning/queue-b on develop. The manager should confirm `3554ba` is queued.

Manager SIGNOFF: pending.
