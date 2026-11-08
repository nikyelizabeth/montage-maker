# UX-fonts-probe-evidence
Agent: claude
Result: done

Probe: `planning/app/checks/ux-fonts-probe.mjs` (run via `planning/hw.ps1 check`, isolated data under %TEMP%, no network used; fonts are bundled @fontsource).

| Check | Element | Computed first family | Loaded (document.fonts.check) | Result |
|---|---|---|---|---|
| Title | `.brand-wordmark` (Home top bar), 700 | Space Grotesk | true | PASS |
| Button | first `button`, 400 | Inter | true | PASS |
| Transport counter | injected `.transport-time` | Share Tech Mono | true | PASS |
| Script line | injected `.script-line` | Courier Prime | true | PASS |

Notes
- Counter and script-line use injected fixture elements (decision in task: Stage has no script lines yet; Home has no transport). The CSS rules they exercise are the real ones in styles.css (`.transport-time, .timecode …`, `.script-line`).
- Title probe matched the wordmark (first match of the selector list), not the "Good evening" greeting heading.

Evidence
- planning/reports/fidelity/typography-live-app.png (live app with fixture)
- planning/reports/fidelity/typography-side-by-side.png (TypographyV1.png board vs live app)

No product code changed. Follow-ups: none.
