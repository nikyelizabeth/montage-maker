# Task

Status: queued
Model: sonnet
Agents: claude,cursor
Id: FIX-REACH-09-browser-save-to-library-review
Release: reachable sweep (next dev build)
Lane: B
Size: small
Depends: UIREVIEW-REACH-09-browser-save-to-library
Owns: src/renderer/src/components/BrowserMedia*.tsx, src/renderer/src/styles.css (browser media panel rules only), test/browserSaveToLibrary.test.ts, planning/app/checks/reach-09-browser-save-to-library.mjs, planning/app/shots/reach-09-browser-save-to-library-*, docs/help/browser/images/browser-save-to-library-mirage.png, planning/reports/FIX-REACH-09-browser-save-to-library-review.md
Must-not-touch: native/, scripts/, preload/main IPC, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the differences in planning/reports/UIREVIEW-REACH-09-browser-save-to-library.md.

## Checkpoints
1. (medium, #1) The Media panel never scrolls horizontally: the "Only part of the video or sound" fieldset, its From/To inputs, the Precise select and the helper paragraphs wrap/shrink to the panel width (min-width: 0, max-width: 100%). Done when: the 1366x768 mirage and light shots show no horizontal scrollbar and the full helper text and select are readable.
2. (low, #2) Make the Save to Library button the visually primary toolbar action (brand button style, shared token) when the panel is closed; keep Media as is. Done when: shot with the panel closed shows it in the brand style; both kept in the registry.
3. (low, #4) When there is no Library, disable Save to Library's extra effect honestly: keep the message and add no new IPC; the button tooltip says the Library is missing. Done when: browserSaveToLibrary test covers the tooltip text.
4. Re-shoot mirage, light, hardware, hc with `planning/hw.ps1 check planning/app/checks/reach-09-browser-save-to-library.mjs` (11/11), Read your own shots, update the help image with `npm run help:shot`.

## Manager decisions
- Media button and Save to Library both stay (owner). No Downloads|Captures|Bookmarks strip. Send to project stays REACH-10.
- Run `npm run typecheck`, the targeted tests, and full `npm test` before the last commit (CSS touched). No further UIREVIEW beyond 3614b091b (review-loop cap).
