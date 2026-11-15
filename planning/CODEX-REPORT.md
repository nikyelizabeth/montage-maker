# CODEX-REPORT: FIX-R12b-strip-sidechain-review

Agent: claude-opus
Result: done

Journey status: Music Studio "duck music under a voice" unchanged and passing; the not-playing Key source state is now readable.

What: the Key source cell is two grid columns (three while a stored key does not play); the closed select reads "<track> — not playing"; the shared Select's error state marks it (red border, aria-invalid, reason note as accessible description; tooltip kept); 8 px from the select to the "Key high-pass" label.

Evidence: stripKeySource 3/3; typecheck clean; build ok; full npm test 5322 tests, 5314 pass / 0 fail / 8 skip; review harness uireview-strip-sidechain-key passAll at 1366x768 and 1440x900 (new checks: label fits 171/231 px, aria-invalid + is-error, gap 8 px); gate-missing shots read in mirage, light, hc at both sizes.

Follow-ups: none (review-loop cap: no second UIREVIEW). Full report: planning/reports/FIX-R12b-strip-sidechain-review.md.
