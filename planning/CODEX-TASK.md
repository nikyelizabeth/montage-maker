# Task

Status: done
Model: sonnet
Id: UX-home-shell-150-width
Release: 1.6.8
Lane: A
Size: small
Depends: UX-onboarding-150-fit
Owns: src/renderer/src/styles.css (Home top bar / `.home-avatar` rules only), planning/app/checks/ (one new small check)
Must-not-touch: native/, export pipeline, encryption/unlock logic, project data format

## Goal
Found by UX-onboarding-150-fit: at 150% interface scale on a 1366x768 window (CSS viewport 911 px) the Home shell is 957 px wide (`SPAN.home-avatar` right edge 957, `SPAN.home-avatar-dot` 944), so Home itself gets a horizontal page scrollbar. Onboarding only hides it while its overlay is open.

## Manager decisions (already made)
- Reorganize/shrink the Home top bar at narrow CSS widths (overflow menu or wrap); no Home feature is removed. Menu row stays (owner rule).

## Checkpoints
1. Find which Home top-bar items overflow at 911 px and fix with the shared overflow pattern. Done when: harness at 150% reports `document.documentElement.scrollWidth <= innerWidth` on Home (PASS line), 100% unchanged.
2. Typecheck, relevant tests, full `npm test` + `npm run build` once; Status done.
