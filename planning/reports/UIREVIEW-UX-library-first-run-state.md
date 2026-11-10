# UIREVIEW-UX-library-first-run-state

Agent: claude
Result: done
Verdict: **PASS**

Reviewed independently (I did not build it). I Read all 8 evidence PNGs in `planning/app/shots/ux-library-first-run-state/`: fresh-library in mirage, studio, hardware, light, gray, pink and hc, plus missing-library-mirage. I also read the builder report `planning/reports/UX-library-first-run-state.md`. No product code was changed and no commands were run; the shots were already present.

## Standing owner rules
- Menu row File Edit View Media AI Tools Window Help is present on every shot.
- The AI button is in the brand gradient and the studio pill is on the left.
- The Library page is reached through the shared page selector, with no second selector.
- Wording is honest: nothing is imported or moved, and "Everything stays on this computer".
- Create and Choose folder actions are present in both states.

## Difference table
| element | intent (audit F13) | app | difference | severity |
|---|---|---|---|---|
| Fresh profile: error copy | no "not found / reconnect" | absent in all 7 themes; "Create your Library" with "Create the Library here" and "Choose another folder…" | none | ok |
| Fresh profile: info shown | calm first-run | folder path, free space and a safe "stays on this computer" note | none | ok |
| Remembered-but-missing folder | reconnect copy kept | "Library folder not found … still remembered; reconnect the drive, or use Choose folder" shown | none | ok |
| Per-theme readability (mirage, light, gray, pink, hc) | readable text, visible buttons | title, body, buttons, path and focus-style pill all legible; hc has strong outlines; light contrast is fine | none | ok |
| Studio and hardware themes | visibly distinct themes | studio is pixel-identical to mirage; hardware is only slightly darker | may be a theme-application quirk or very similar palettes; outside F13 scope | low |
| Missing state: heading | heading should match the situation | heading still reads "CREATE YOUR LIBRARY" above an error, with "Create the Library here" as the primary button | mixed message; it works but is less clear than a "Reconnect your Library" heading | low-medium (pre-existing, polish) |
| Missing state: layout | tidy | "Library folder not found" appears three times (label, body, path row); the label and path grid is misaligned and the free-space text sits off to the right | redundant and cluttered | low (polish) |
| Fresh state: Library selector | none expected | a "library" dropdown shows at top-left although no Library exists yet | slightly odd on first run | low |
| Fresh state: path row | tidy | the path wraps awkwardly ("\mm / -h1\…") in a narrow right column; label and value are not aligned | cosmetic | low |

MISSING: none. Every F13 acceptance item is met.

## Why PASS
The F13 intent is honest UI, and it holds. First run no longer looks broken, error copy appears only when a remembered Library is gone, and the actions are intact. The remaining differences are cosmetic, pre-existing and low severity. Per the review-loop cap, I did not queue a fix task. They go to the visual-polish v5 hold:
1. Heading and primary action wording on the missing state ("Reconnect your Library"), and de-duplicating the "not found" text.
2. Aligning the label and path rows and the free-space line.
3. Hiding the Library selector when no Library exists.
4. Checking whether the studio theme really differs from mirage.

The manager writes the SIGNOFF line.
