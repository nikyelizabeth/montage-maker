# UIREVIEW-DAW-E2c — Plugins dialog: "Scan as Trusted…" + confirmation

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 8 low). No fix task queued.

Reviewer did not build this. No mockup board exists for this dialog; judged against docs/spec/ux-guidelines.md (Dialogs row: focus entry/trap/return, labelled controls, explicit primary action, Esc safely cancels, destructive operation previews effects and confirms), the neighbouring Plugins dialog (UIREVIEW-DAW-E2 / FIX-DAW-E2) and the shared `ConfirmDialog` (src/renderer/src/components/JobsCleanup.tsx:9) on the shared `Dialog` (src/renderer/src/ui/Dialog.tsx).

## Evidence read (images opened and looked at)
- planning/app/shots/daw-e2c-trusted-confirm-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png (all 7)
- planning/app/shots/daw-e2c-trusted-after-1366x768.png, daw-e2-plugins-1366x768.png
- docs/help/music/plugins.md "Scan as Trusted" + images/plugins-trusted-scan.png, images/plugins-quarantine.png
- builder report planning/reports/DAW-E2c-trusted-scan.md; harness planning/app/checks/daw-e2-plugins.mjs (Trusted checks, lines 131-153)

Standing owner rules checked: menu row File Edit View Media AI Tools Window Help present in every shot; studio tabs read "Video | Music | Music Video"; no explanation paragraph added to the working UI (the warning text is the confirmation itself, explanations live in the help page); all 7 themes readable; honest UI (the warning states what Trusted cannot protect, incl. undetected other windows/profiles; help says "Found · Trusted scan" does not mean trusted for use).

## Visual table
| Element | Expected (guideline / neighbouring UI) | App | Difference | Severity |
|---|---|---|---|---|
| Confirmation dialog | Shared ConfirmDialog, title as question, body, Cancel + action right-aligned | "Scan as Trusted?", 460 px, Cancel + "Scan as Trusted" right, × close | none | — |
| Danger OK button | Danger styling, not filled primary | Outlined red/danger text in mirage, studio, hardware, light, pink, hc | Gray theme: danger text reads pink-ish rather than red (theme's danger token); still distinct from Cancel and readable | low |
| Warning icon | Shared Dialog offers `icon: 'warn'` / `danger: { object }` variant | ConfirmDialog passes neither: no warn badge, file not shown as a separate object line | Risky confirmation looks the same as a neutral one apart from the button; acceptable because the body leads with the file path and the button is danger-styled. Changing it means changing the shared ConfirmDialog (outside the fix Owns) | low |
| Warning text | Names file, SHA-256 prefix, vendor claim, risk; short enough to read | Path + "(SHA-256 2f8ff4609dea…)" + "does not name its vendor" + "outside the plugin sandbox for up to 30 seconds: it can read your files and use the network" + other windows/profiles not detected + "Only scan plugins from vendors you trust." (6 lines, ~70 words) | One dense paragraph; the risk sentence sits mid-paragraph rather than first. Readable at 1366x768, no clipping | low |
| Row actions | Neighbouring "Try again" ghost buttons, per-file aria-label | "Try again" and "Scan as Trusted…" side by side, same ghost style | Look-alike styling for a safe and a risky action; differentiated only by label + ellipsis (which signals a dialog follows). Risky action does not look primary | low |
| Quarantine detail line | No repeated text | "This plugin could not be read inside the plugin sandbox." + detail "the plugin module could not be loaded inside the sandbox" | Detail nearly repeats the message (pre-existing from DAW-E2b, not this task) | low |
| After-scan list | Crash result shown like other quarantines, no Trusted offer after crash | "The scanner crashed while reading this plugin." + "exit code 0xC0000005", only "Try again" | none | — |
| "Found · Trusted scan" note | Visible on Found rows from a Trusted scan | No shot: the stub plugins cannot produce a Found Trusted row; help page describes it | Not visually verified (evidence gap; real-plugin follow-up 3520d can shoot it) | low |
| 1366x768 fit | No dialog scrollbar, actions in view | Plugins dialog and confirmation fully in view, status bar and taskbar area clear | none | — |
| Help page | Section + real harness image | "Scan as Trusted" section, plugins-trusted-scan.png = the mirage harness shot, plugins-quarantine.png shows the new row action, test-folder note present | none | — |

## UX check table
| Check | Result | Severity |
|---|---|---|
| Duplicate / look-alike controls ("Try again" vs "Scan as Trusted…") | Same ghost style, adjacent; label + ellipsis differ; only on sandbox-refused/timeout rows (harness: exactly 1 row offered) | low (see visual table) |
| Priority tier: risky action must not look primary | Row action is a ghost button (Advanced/contextual tier); in the dialog the risky action is outlined danger, not filled primary | pass |
| Warning clarity | Names file, SHA-256 prefix, vendor claim (or none), risk, time limit, what is not detected; ~70 words | pass (low note on density/order) |
| Danger styling of OK | `kind="danger"` in all 7 themes | pass |
| Cancel / safe default | Dialog focuses the first focusable element (header ×, which cancels); Enter on a focused button activates that button only; shared Dialog never sends Enter to a danger button. Cancel itself is not the initially focused control | low (safe, but Cancel is not the focused default) |
| Keyboard: Tab reaches row action | Harness (builder run, 28/28): real Tab order Search > Scan > filters > Try again > Scan as Trusted > Add folder > Close with rings | pass |
| Dialog traps focus, Esc cancels | Shared Dialog: Tab trap, Escape closes (ConfirmDialog is dismissible), focus returns to the opener. Harness does not press Esc / Tab inside this specific dialog | pass by shared contract; low evidence note |
| 1366x768 fit | fits | pass |
| All 7 themes readable | mirage, studio, hardware, light, gray, pink, hc: body text, title, both buttons readable; hc outlines visible | pass |

## Low notes (no fix task; for a later polish pass if the manager wants)
1. Consider `icon: 'warn'` on this confirmation (needs a ConfirmDialog prop; shared component change).
2. Lead the warning with the risk sentence, then path/hash/vendor on their own line.
3. Give "Scan as Trusted…" a warning tone or move it into a row "More" menu if more row actions arrive.
4. Initial focus on Cancel (`autoFocus`) for this risky confirmation; Dialog already keeps an autoFocus target.
5. Gray theme danger token reads pink.
6. Quarantine detail duplicates the message (DAW-E2b text).
7. Shoot "Found · Trusted scan" and a `timeout` row offering Trusted when 3520d runs real plugins.
8. Harness: add Esc-cancels and Tab-stays-inside checks for this dialog.

## Not done / follow-ups
None required (PASS). Manager writes the SIGNOFF line.
Dirty paths on entry (not committed by this task): many planning/ files from other lanes/runner (planning/CODEX-LOG-C.md, CODEX-TASK-C.md, CURRENT-RULES.md, app/checks/*, app/shots/*, …).
