See planning/REPORT.md at the time of writing (copy):

Task: F4-qa-before-1.6 · Result: partial (no release blocker found in what was reviewed; several listed checks not done)

Commit: ba67465 QA: pre-1.6.0 fixes. Fixed: scene pictures ignore background media (protected flag and key), pictures not released on project load, capture flicker/seek revert. Typecheck clean; full suite 2 clean runs (1254/1255 pass, 1 skipped), 2 intermittent stalls not attributed. Not done: multi-scene/GIF/panel menu/assistant/Browser menu action checks (native menu has no hook; extraction refuses local addresses). In-app: editor, Add panel, Storyboard picture, Browser view pass (planning/app/shots/f4-*.png).
