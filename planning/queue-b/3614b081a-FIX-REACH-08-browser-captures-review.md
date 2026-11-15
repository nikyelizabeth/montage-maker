# Task

Status: queued
Model: sonnet
Agents: claude,cursor
Id: FIX-REACH-08-browser-captures-review
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-08-browser-captures-panel
Owns: src/renderer/src/components/BrowserCaptures.tsx, src/renderer/src/styles.css (browser-cap-* rules only), test/browserCaptures.test.ts, test/browserBoxes.test.tsx, planning/app/checks/reach-08-browser-captures.mjs, planning/app/shots/reach-08-browser-captures-*, planning/reports/FIX-REACH-08-browser-captures-review.md
Must-not-touch: native/, scripts/, preload/main IPC, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the differences in planning/reports/UIREVIEW-REACH-08-browser-captures-panel.md. No further UIREVIEW (review-loop cap).

## Checkpoints
1. Row title gets priority: the title shows the full name when it fits and truncates with an ellipsis only when too long (tooltip keeps the full name); the meta goes on its own second line (muted, small, truncates after the title). Done when: in the 1366x768 shot with seeded "Waves on pebbles.wav" / "Wind on dunes.wav" both names are fully readable in mirage and light.
2. Header "?" matches the Downloads box "?" size and style; focus ring only on :focus-visible. Done when: the mirage shot has no oversized circle and the harness `?`/Esc check still passes.
3. Row action: use the Library icon (not the external-link glyph) or make the row the click target, keeping the "Show in Library" label and `workspace.library`. Done when: browserCaptures and browserBoxes tests pass.
4. Re-shoot mirage, light, hardware, hc with `planning/hw.ps1 check planning/app/checks/reach-08-browser-captures.mjs` (14/14), Read your own shots, and update docs/help/browser/images/browser-captures-mirage.png with `npm run help:shot`.

## Manager decisions
- Captures stays an own box (no tab strip). Empty-state sentence stays. "Open Library…" header button stays.
- Run `npm run typecheck`, the targeted tests above, and the full `npm test` before the last commit (CSS touched).
