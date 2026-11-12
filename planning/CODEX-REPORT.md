# FIX-UX-in-app-help-review: Help panel search on every tab, compact Show-me callout

Agent: claude-opus
Result: done
Full report: planning/reports/FIX-UX-in-app-help-review.md

Journey: Help on Home, Video Studio and Music Arrange works: open (? Help / F1), search from any tab, open a guide, run Show me, close it with Esc. No stage regressed.

- M1 fixed: "Ask or search help…" is under the tabs on For this screen, Guides and Shortcuts. Typing lists matching guides, Enter opens the first one, and Esc clears the box.
- M2 fixed: the Show-me callout has Back / Next plus one ✕ (Esc also closes). Skip tour, Restart and the duplicate Next tooltip are gone. All 39 tour steps are now one sentence of 80 characters or less, and a test enforces this.
- Lows fixed: footer "Works offline · guides ship with the app", boxed keycaps.
- Checks: typecheck ok. help.test 6/6. Full npm test 4039: 4036 pass, 0 fail, 3 skipped. Build ok. docs:map regenerated. Harness ux-in-app-help-fix 16/16 at 1366x768 (Home + Music Arrange). ux-in-app-help 8/8 at 1440.
- Follow-up: planning/queue/3554c1b-UIREVIEW-UX-in-app-help1a.md (already queued, last review round).
