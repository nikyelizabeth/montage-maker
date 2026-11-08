# UX-qa-ui-a11y-studio-switch
Agent: claude

## What
- `components/Header.tsx` studio-switch Menu: aria-label for Combined is now "Combined studio (switch Studio)" so it contains the visible "Combined studio".
- `ui/Popup.tsx` Popover: when the trigger is a plain string and the aria-label does not contain it, the name becomes "<trigger> (<label>)", e.g. "More (Arrangement options)". Visible labels unchanged.

## Tests
- `npm run typecheck`: clean.
- `npm run build`: ok.
- `npm run qa:ui -- --matrix=smoke` before rebuild (stale out/): 42 fail incl. 14 axe label-content-name-mismatch. After rebuild: 28 fail, pass 115, untested 5, ZERO axe/label-content-name-mismatch rows. The 28 remaining are all `visual:` baseline diffs (not in scope; test/ui/baselines untouched).

Result: done
