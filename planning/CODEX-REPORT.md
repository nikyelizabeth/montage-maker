# CODEX-REPORT: UIREVIEW-QA-all-themes-sweep-now

Agent: claude-opus
Result: done. Verdict: FAIL (0 high, 1 medium, 6 low). Full text: planning/reports/UIREVIEW-QA-all-themes-sweep-now.md

Journey status: no journey stage regressed; Home, Music (empty), Video step 1, Command Search and Preferences usable in all 8 themes.

- Read 40 baselines (home/music/video/command-search/settings x mirage, studio, hardware, light, gray, pink, hc, hc-light at 1366x768@100) + boards HomeV2.png, MainV3.png.
- Passes: Mirage brand (A1 mark, wordmark gradient, pink identity); music LCD violet ink + play key; Home clock and Video chip; accent-coloured range/checkbox/toggle; Command Search group headers and selected row; focus rings in Preferences.
- Medium: Light/HC-light Video media tiles — index badge (`.index`, inherits `--text`) and "shared" chip (`.chip-mini.shared`, `--muted`) are dark text on a fixed `rgba(0,0,0,.6)` scrim, unreadable.
- Lows: "shared" chip looks overstruck on dark themes; Studio/Hardware near-identical to Mirage; pale idle meters on Light; Settings search placeholder clipped; harness evidence (Settings shows "Mirage"/HC unchecked in every baseline; Music audio state differs per theme).
- Follow-up: planning/queue/3462h1a-FIX-UIREVIEW-QA-all-themes-sweep-now.md (then review 3462h1b).
- No product code, tests or baselines changed.
