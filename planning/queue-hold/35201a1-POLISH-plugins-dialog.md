# Task

Status: queued
Model: sonnet
Agents: claude
Id: POLISH-plugins-dialog
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-DAW-E2-plugins-dialog-review
Owns: src/shared/commands.ts (music.pluginBrowser entry only), src/renderer/src/styles.css (plugin dialog rules only), test/commands*.test.ts
Must-not-touch: src/main/, native/, src/shared/plugins/, test/ui/baselines

# Goal
Low polish left after the single FIX-DAW-E2 round (review-loop cap: held, not a review loop).

## Checkpoints
1. Ctrl K shows `music.pluginBrowser` under the same group as its menu (Tools), not "View" (src/shared/commands.ts:131). Done when: the commands test asserts the category and Ctrl K lists "Plugins… Tools".
2. Plugin names wrap ("Crashes On / Scan.vst3") at 1366x768 because Status takes the width: give the Name column a min width from tokens or let the Status reason wrap first. Done when: `npm run harness:plugins` shot shows one-line names for names up to ~24 characters.

## Manager decisions
- Keep "Try again", "Found", "Standard" wording and the list-only scroll region from FIX-DAW-E2.
- No new UIREVIEW for this polish.
