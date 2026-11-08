# UX-bundle-fonts
Agent: Claude
Result: partial (follow-up: planning/queue/3444bbbbd-UX-fonts-scale-probe.md)

Done: steps 1-4, 7. @fontsource inter / space-grotesk / share-tech-mono / courier-prime installed (each LICENSE contains "SIL OPEN FONT"), hand-written src/renderer/src/fonts/fonts.css (font-display: block, latin + latin-ext), imported once in main.tsx; `--font-family-script` added; raw Consolas/ui-monospace/Segoe UI in styles.css replaced by tokens; four OFL notices in src/shared/notices.ts + docs/DEPENDENCIES.md.
Left on purpose: compositor.ts, text/fonts.ts, TextPanel.tsx name fonts as user-selectable text content (export parity).
Tests: `npm run typecheck` ok; test/notices.test.ts 2 pass 0 fail; `npm run build` ok, 20 woff2 files emitted into out/renderer/assets.
Not done: steps 5, 6, 8, 9 (no in-app probe or screenshot run). Fidelity checklist: fonts load = built, rendering = UNVERIFIED.
