## STATE (updated 2026-11-07 by claude)
Last commit: see git log (UX-fidelity-home checkpoint 1 part)
Done: CP1 part (HubView greeting/clock/Continue/Create/recent sort)
Next action: run queue file 3444bb-UX-fidelity-home-b.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-fidelity-home
Release: 1.6.8
Lane: A
Size: large
Depends: none
Owns: src/renderer (Home, Login, Onboarding, top bar, Ctrl K dropdown)
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format (visual work; UI prefs only)

## Goal
Rebuild Home to match HomeV2.png exactly (and HomeCompact.png at 1366x768): top bar with logo + MONTAGE MIRAGE wordmark, main nav, Ctrl K search with grouped results dropdown, Customize button and customize bar (presets, reorder, hide), avatar; greeting by time of day; status strip (live clock, editing time this week, jobs running); Continue card with preview, colour strip, Resume and Also open; Create cards row (Music, Combined, Video, Live, Image, Document) with icons and colour top borders; Recent projects grid with thumbnails, kind badges, favourites star, sort buttons, hover Open/Duplicate/more; right sidebar with Jobs (detail, Pause/Cancel/Show log), Templates with previews, What's new, Library, Add section; faint logo watermark. Login.png and Onboarding.png likewise.

Visual target: planning/designs/concept/ (see README there; PNG + .dc.html source). Owner 2026-11-07 17:59 PT: the UI must look like the approved mockups. The manager compared the qa:ui screenshots to the mockups at 18:05 PT and the gap is large (plain Home list, empty-looking Music/Combined, old Video wizard layout). Rule: match the look exactly with the shared component library, tokens and registries; never fake data - a lane or control whose feature is not built yet is simply not shown; never remove a feature (reachability test must pass).

## Checkpoints
1. Home layout and sections per HomeV2 (only real data; Live/Image/Document cards open their existing studio or show 'Coming soon' disabled if the studio does not exist yet).
2. Customize mode with presets, reorder and hide, saved per profile.
3. Ctrl K grouped results dropdown styled as in the mockup.
4. HomeCompact 1366x768 behaviour (sidebar rail, Create 3x2).
5. Login and Onboarding to their PNGs.
6. Side-by-side: harness screenshot of the real app (populated fixture, 1440x900 or the board size, Mirage theme) next to the concept PNG in the report, with a list of every visible difference and its fix or reason. Typecheck, targeted tests, reachability test, then full npm test + build before the final commit. Report planning/reports/UX-fidelity-home.md, Status: done.
