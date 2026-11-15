# UIREVIEW — REACH-11 HD-3 offline Help viewer
Agent: claude
Result: done
Verdict: **FAIL** (3 medium, 2 low). Fix task: planning/queue-b/3614b111a-FIX-REACH-11-hd-3-offline-help-viewer-review.md; follow-up review 3614b111b-UIREVIEW must follow it.

Reviewed (all read as images): reach-11-offline-help-{mirage,light,hc}-1366x768.png, reach-11-offline-help-ctrlk-mirage-1366x768.png, planning/designs/concept/NotifyHelpV1.png (Help panel intent: side panel, 3 tabs, search box, "Works offline" footer). Builder report read. No product code changed.

## Difference table
| # | Element | Board / intent | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Page title | One heading per page | "IN-APP HELP" appears twice back to back (once as the small caps label under "Offline reference · settings/in-app-help.md", then again as the page h1) | Duplicated title wastes the top of a 1366x768 panel | medium |
| 2 | Markdown rendering | Readable page | Nested/indented list items render as run-on paragraph text with literal "- " dashes ("- For this screen — ... - Guides — ... - Shortcuts — ...") | Renderer drops nested list structure; page reads as broken | medium |
| 3 | Ctrl K evidence | Discoverable via Ctrl K (task UX check) | reach-11-offline-help-ctrlk-mirage shot is the same Help panel as the first shot; no Command Search palette or help.page.* rows visible | Ctrl K discoverability is claimed but not shown in evidence (harness says 7/7, the shot does not prove it) | medium |
| 4 | Help panel frame | NotifyHelpV1: tabs + search + footer | Matches: For this screen / Guides / Shortcuts tabs, search box, "Works offline · ... no network" footer, Esc/close | none | ok |
| 5 | Back navigation | n/a | "← All topics" link present, low-contrast small text but legible in mirage/light/hc | Link is easy to miss; no visible focus style shown | low |
| 6 | Page meta line | n/a | "Offline reference · settings/in-app-help.md" shows a raw source file path to the user | Developer-facing path in user UI | low |
| 7 | Themes | All themes readable | Mirage, Light, High contrast all readable; focus ring on search visible in all three | none | ok |
| 8 | Offline honesty | No network claim | Footer says "Works offline · ... no network"; external links text only per builder report | none | ok |

## MISSING (with reason)
- Gray, Pink, Studio, Hardware themes and 100/125/150/200% scales: not shot by the builder; the all-themes gate expects them. Fix task asks for them.
- Keyboard walk (Tab into page, "← All topics" focus, Esc): no evidence; asked for in fix task.
- Board has no offline-page view; the opened Markdown page is judged against docs/help/settings/in-app-help.md and the UX philosophy only.

## Duplicate controls / discoverability
No duplicate controls found. Entry points per builder report: Help menu, F1, "? Help", Guides > Offline reference, Ctrl K (unproven, see #3).
