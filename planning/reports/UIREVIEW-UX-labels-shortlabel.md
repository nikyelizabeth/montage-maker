# UIREVIEW-UX-labels-shortlabel

Agent: claude
Result: done
Verdict: **PASS** (no high/medium differences; 4 low notes, no fix task queued)

Reviewed: all five shots in `planning/app/shots/ux-labels-*.png` (each Read), the builder report `planning/reports/UX-labels-shortlabel.md`, and source for the Preferences label (`PreferencesDialog.tsx:108`, `SetupWizardParts.tsx:67`). No board exists; judged against F10/F14/F16/F19/F20, naming consistency, the help-text rule and the owner philosophy. Product code untouched.

## Difference table
| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| Quick studio tabs @1366 | Video / Music / Music Video visible on Quick (F19) | Visible, centred-left, active tab ringed; Quick/Advanced toggle, estimate chip, Export, AI all fit | none | ok |
| Music bar | Arrange / Mix / Editor, no second Search (F14/F20) | Arrange / Mix / Editor; no Search; Est. chip, Export mix, AI present | none | ok |
| Timeline selection help | Hint behind "?" popover, not a permanent line | "?" button; popover with click/Ctrl/Shift text; toolbar clean | popover overlaps the Overview strip while open (expected for a popover) | none |
| Page pill list | Settled names: Split / Trim, Jobs, Media Player | Video Studio, Music Studio, Music Video Studio, Home, Library, Media Player, Browser, Split / Trim, Convert, Jobs | none; Music Video naming correct | ok |
| Pill casing | One casing | Pill reads "Video studio", list reads "Video Studio" | casing mismatch (pill lower-case "studio") | low |
| Music tab "Editor" vs bottom "MIDI Editor" | No look-alike labels | Bar tab "Editor" and bottom dock tab "MIDI Editor" coexist | look-alike; context differs (studio view vs dock) so understandable | low |
| Preferences "Open Video Studio in" | Wording changed | Shot shows only the top of Preferences, so the row is not visible; source confirms the text in both Preferences and the setup wizard | evidence gap only, not a product defect | low |
| Preferences shot state | Clean modal | Page-pill menu left open behind the modal | stray state in the screenshot | low |
| Preferences search placeholder | Full text | "Search settings (theme, b" clipped | clipped placeholder (pre-existing, not part of this task) | low |
| Menu row, AI button, estimate chip | Standing owner rules | File Edit View Media AI Tools Window Help present; AI gradient button present; estimate chip beside Export in both studios | none | ok |

## Usability table
| Check | Result |
|---|---|
| Duplicate controls | Music Search removed, which fixes F14. Video preview toolbar (Split/Blade/Remove/Ripple/Focus) and timeline toolbar (Split/Blade all/Blade) still overlap; that belongs to UX-one-edit-toolbar, not this task. |
| Look-alike labels | "Editor" vs "MIDI Editor" noted (low). |
| Tier | Selection help moved to a "?" popover (secondary/rare), correct under the help-text rule. |
| Registry consistency | Labels come from `commands.ts` `shortLabel`/`commandCompactLabel`; the page pill list and tabs agree. |
| 1366 usability | Quick bar fits at 1366 with no clipping. |
| Keyboard/focus | Not provable from static shots. The builder's check passes; no regression visible (focus ring shown on the Preferences search field). |

## Follow-ups (not blocking)
- Optional polish for the visual polish v5 hold list: pill casing "Video studio" vs "Video Studio"; Preferences search placeholder clipping.
- Review-loop cap applies (one UIREVIEW round); no fix task written.

Manager writes SIGNOFF.
