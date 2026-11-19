## STATE (updated 2026-11-19 by claude-opus)
Last commit: (this commit) CE-entry-points-design boards + report
Done: cp1, cp2, cp3
Next action: none — owner sign-off of the Entry*V1 boards releases queue-hold/3799a21b-CE-entry-points-build.md
Failing: none
Files in progress (uncommitted): none from this task (entry-dirty planning/app/shots/*, planning/app/checks/ux-export-versions.mjs, deleted ALERT-A file left untouched)

# Task

Status: done
Output: see git log for "CE-entry-points-design" (claude-opus)
Model: opus
Agents: claude-opus
Id: CE-entry-points-design
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-audit-design
Owns: planning/designs/concept (boards), planning/design/DESIGN-DECISIONS.md, planning/reports/CE-entry-points-design.md
Must-not-touch: src/ (design only; NO build until the owner signs off)
Tests: board count check (boards on canvas = .dc.html = .png), INDEX.md updated
Patent: none known
Common: COMMON.md

## Goal
Owner 2026-11-12 19:24 (ADDENDUM-SUITE-GAPS "Editor entry points"): one project and one timeline, three ways in: Quick (montage wizard / templates / auto montage), Story (storyboard cards / text-based editing), Timeline (pro editing). Every Quick/Story result opens as a normal editable timeline. Home asks "What are you making?". Mockups first; the OWNER signs off before any build task is released. This is an owner-authority UX decision (new navigation concept): ask once, batched, with one recommendation; never block other tasks.

## Checkpoints
1. Audit existing Quick mode, scene templates, montage wizard, Home screen. Done when the report lists what each entry point reuses (no second editor, no second project format).
2. Mockup boards (Home "What are you making?", Quick, Story, Timeline switch, hand-off back and forth) in all themes at 2 sizes, committed with `git add -f` as PNG + .dc.html, INDEX.md + canvas.json refreshed. Done when counts match.
3. Report with ONE recommendation and the open owner questions; write the build task `3799a21b-CE-entry-points-build.md` into queue-hold with `Status: held (owner sign-off)`. Done when the owner decision is recorded as "needs owner" in the log; the release does not wait for it.

## Manager decisions
Entry points do not change project content or hide data (Quick/Standard/Pro rule); Story/text-based editing is a view over the same ops; no new engine.
