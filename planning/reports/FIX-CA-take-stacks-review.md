# FIX-CA-take-stacks-review
Agent: claude
Result: done

## What
- M1: `TakeStackFields.tsx` now renders the stacked block first: "Showing: …" with **Confirm take** inline, then "Originals stay in the library." and the note, then the alternates (Swap/Split), then suggestions. Confirm and the assurance no longer sit below the fold at 1280x800.
- M2: harness `ca-take-stacks.mjs` adds an in-view assertion plus shots: `ca-takes-split-refuse.png` (note in frame), `ca-takes-empty.png`, `ca-takes-protected.png` (protected take left out of the suggestion, shows 2 takes, never grouped). Mirage/light/hc shots re-shot.
- Copy never implies deletion.

## Tests
- typecheck clean; `npm run build` ok.
- Harness: `ALL PASS 13` (incl. "Confirm take, originals line and split-refuse note are in view at 1280x800" and empty/protected state text).
- qaUi/shortcutSnapshot/automation/uiSecurity: tests 113, pass 113, fail 0.
- Read `ca-takes-split-refuse.png`: Confirm take, originals line and refuse note visible.

## Notes
- Protected state is evidenced by suggestion exclusion (the "Protected media cannot be grouped" note is unreachable through suggestions; code path unchanged).
- Lows (Alternates vs Confirm label, other themes) not done. Re-review: manager queues `2000b22b-UIREVIEW-CA-take-stacks-fix`.
