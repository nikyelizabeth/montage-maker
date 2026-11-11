# UIREVIEW-UX-project-lock-button-and-lock-with-app

Agent: claude
Result: done
Verdict: PASS (no high or medium differences; 3 low notes)

Reviewed independently. I read all three app shots in `planning/app/shots/project-lock/` and the parent report. I also read `Header.tsx` 272-295 for the label and tooltip. There is no concept board for this owner request, so I judged against the owner wording (2026-11-10 21:08) and CURRENT-RULES.

| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| Tiny project-lock (studio bar, left of title) | Small, distinct from the app Lock, shown only for a protected and unlocked project | Outline padlock about 20px, left of "Untitled"; absent in `toolbar-no-project-lock.png`, present in `toolbar-with-project-lock.png`. App Lock stays in the top bar as a labelled "Lock" button | None | - |
| Look-alike risk (app Lock vs project-lock) | Not confusable | App Lock is a labelled, outlined pill in the top bar. The project-lock is an unlabelled, tiny ghost icon beside the title | Same glyph family, but the size, position and label make them distinct | Low (note) |
| Tooltip / aria label | Says what it locks | "Lock this project", `aria-label` the same, `aria-keyshortcuts` Control+Alt+L | The tooltip omits the shortcut and the "returns Home" effect. The Ctrl K entry explains both | Low |
| Layout shift | Title does not jump | Title and Saved chip move about 17px right when the lock appears (Untitled x≈643 → 660) | Small shift when a project is protected or unprotected | Low |
| Priority tier | Secondary: contextual, only when relevant | Hidden unless the project is protected and unlocked | Correct | - |
| Duplicate controls | One command, one registry implementation | `project.lock` in `commands.ts:105` (Mod+Alt+L, needs unlocked + project-protected). The button and Ctrl K use `lockProjectAndGoHome` | Home card "Lock now" is a separate in-Home path that calls plain `lockProject`. This is acceptable because the project is already on Home | - |
| Preferences → Security row | Toggle, default ON, plain wording | "Lock open projects when the app locks", ON, one short hint line under it, found via search | The row has a one-sentence hint. This is acceptable (a short single line) under the help-text rule. It could move behind "?" later | Low (note) |
| Home return / app stays unlocked | Project lock returns Home; the app is not locked | Per the parent report and 12/12 harness checks; the toolbar button runs `lockProjectAndGoHome` | Not visible in the stills; relies on the harness result in the parent report | - |
| Themes / scales | All themes OK | Only Mirage is shot | Other themes not evidenced. Low risk: the button reuses the shared `Button` ghost style and tokens | Low (MISSING: no multi-theme shots; the parent task did not ask for them) |
| Raw controls | No new raw controls | Shared `Button`, allowlist unchanged | None | - |

## MISSING
- Shots in other themes (Light, High contrast and so on) and at 125/150/200% scale. Not required by the parent task; I did not request a fix because there is no visible risk.
- A shot of the unlocked → locked → Home transition. The harness covers it (12/12).

## Notes for the owner and manager
- The `toolbar-with-project-lock.png` shot shows the right-hand properties panel with a search for "Protect with password". That is a harness artefact, not an app defect.
- I recommend no fix task. The low items (tooltip wording, 17px shift, hint under the preference) can fold into the next visual polish batch. Tooltip suggestion: "Lock this project (Ctrl+Alt+L)".

Manager: SIGNOFF line is yours (`planning/reports/fidelity/SIGNOFF.md`). I did not touch it.
