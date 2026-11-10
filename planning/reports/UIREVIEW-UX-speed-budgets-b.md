# UIREVIEW-UX-speed-budgets-b

Agent: claude-opus
Result: done
Verdict: **FAIL** (1 medium, 5 low). Fix task queued: planning/queue/3462ic121a-FIX-UIREVIEW-UX-speed-budgets-b.md, re-review planning/queue/3462ic121b-UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b.md. Manager owns SIGNOFF; no sign-off inferred.

Journey status: Home → Recent → open project unchanged and working in the loaded-state shots (ux-speed-home-1, ux-speed-project-1). No journey regression seen. The only failure is accessibility: the Reduce motion setting does not stop the new skeleton pulse.

## Scope reviewed
- Recent cover skeleton (15bd3489): `RecentThumb` + `coversLoading` in `src/renderer/src/components/HubView.tsx:100-103`, `src/renderer/src/App.tsx:477-498`, CSS `src/renderer/src/ui/ui.css:504-512`, `.hub-recent-blank` `src/renderer/src/styles.css:8439`.
- Lazy-view skeleton (a3072c7c): `src/renderer/src/components/lazyViews.tsx` (Music studio, Convert, Split behind `Suspense` + shared `Skeleton`).
- Codex continuation (1dea28ec, 8e044522): measurement tooling only, no UI change. Not re-reviewed as UI.

## Evidence read (Read tool, images opened by the reviewer)
| Image | What it shows | Proves transient skeleton? |
|---|---|---|
| planning/designs/concept/HomeV7.png (Home target per INDEX.md) | Recent grid, all covers loaded; the board draws no loading state | n/a (board has no loading state) |
| planning/app/shots/ux-speed-home-1.png (Mirage, 1440x900) | Home loaded; one Recent card "f1" with a dark cover and Video badge; Continue card with blank gradient tile | **No**: loaded state only |
| planning/app/shots/ux-speed-project-1.png (Mirage, 1440x900) | Video studio after Open, one photo, step 1 Add media | **No**: loaded state only; Video is not a lazy view |

**Transient-state evidence: none exists.** No shot of `.hub-recent-loading` or `data-testid="view-loading"` in any theme. Cover reading finishes in a few ms on a one-project profile, and the lazy chunks load from local disk. Catching either state needs a new harness hook (delay `projectCover` / the chunk import), and this review task may not write harness code (Owns). The fix task asks for that capture. **Untested here:** the skeleton in all 7 themes, at 1366x768, at 125/150/200% scale, with Reduce motion on, and the Music/Convert/Split fallback on screen. Code review stands in for the visual check: both skeletons use only tokens (`--accent-soft`, `--panel-2`, `--space-3`, `--radius-sm`), so they should follow the theme, but no theme was looked at.

## Visual differences (board HomeV7 vs app, skeleton scope only)
| Element | Board | App | Difference | Severity | Verdict |
|---|---|---|---|---|---|
| Recent card cover while loading | No loading state drawn | Pulsing tile (`hub-recent-blank` gradient, accent-soft → panel-2) in the cover frame, same size as the cover | Flexible-tier addition, keeps the card layout stable (no shift when covers arrive) | none | PASS (code; not seen on screen) |
| Recent card cover loaded | Photo/colour cover per project | ux-speed-home-1: "f1" frame is near-black, not the blank gradient | Shows a real (dark) cover, or a blank tile that did not render as the gradient. Can't tell from one shot | low | PASS with note: fix task re-shoots a project without a cover |
| Lazy-view fallback (Music/Convert/Split) | No board | 4 grey skeleton lines, inline `style={{ padding: 16 }}` | Raw px size instead of a spacing token (UI-excellence rule: no raw sizes) | low | FAIL-low |
| Rest of Home (sort chips, mode badges, Today strip, storage card) | HomeV7 | Differs | Not part of this task (measurement and skeleton only); covered by Home fidelity tasks | n/a | not reviewed |

## Usability / UX table
| Check | Finding | Severity | Verdict |
|---|---|---|---|
| **Reduce motion** | The pulse is switched off only under `@media (prefers-reduced-motion: reduce)` (ui.css:507) and the global `data-motion='reduce'` rule (styles.css:7444). The visible Settings › Accessibility "Reduce motion: On" (`AccessibilitySettings.tsx:26`) sets `data-reduce-motion='true'` (`appearance.ts:27`). That only zeroes the `--motion-*` tokens. `ui-pulse` uses a fixed `1.4s`, so with Windows animations on and the app pref On, **both the Recent skeleton and the shared `.ui-skeleton-line` keep pulsing**. Also, "Off" (`data-reduce-motion='false'`) can't bring the pulse back when Windows has reduced motion. `test/hubSkeleton.test.ts:18-20` checks only the media query, so the gap is untested. The shared `.ui-skeleton-line` had this gap before; 15bd3489 copied it to the new class. | **medium** | FAIL |
| Duplicated controls | None added; the skeleton is non-interactive and sits inside the existing card button | none | PASS |
| Look-alike / honest UI | The loading tile is `aria-hidden`; the card stays a working Open button with name + title while loading (clicking opens the project, nothing fake) | none | PASS |
| Priority tier | No new controls; Recent stays Primary | none | PASS |
| Labels / screen reader | Lazy fallback has `role="status"` + `aria-label="Loading Music studio"` etc. (good). The Recent loading state has no announcement, which is acceptable because the card name is already readable | low | PASS |
| Keyboard / focus | Focus order unchanged (no new focusable). Lazy fallback replaces the studio for a moment. If focus was in a now-unmounted view it falls to body. Not observed, untested | low | untested |
| Never-ending loading | `projectCover` rejections are caught per file, so `coversLoading` clears. A promise that never settles would pulse forever (no timeout) | low | note |
| Re-pulse | `coversLoading` resets to true on every `doc.filePath`/`projectLock` change, so cards without a cover pulse again briefly after each open/lock. Cards with a cover keep their image | low | note |
| Small window (1366x768) | Not shot. Skeleton matches the existing cover frame size, so no layout change is expected | — | untested |
| Command registry / Ctrl K | No new commands | none | PASS |

## MISSING (stated reason)
None. The board has no loading state, so the skeleton is a Flexible-tier addition (DESIGN-DECISIONS-level, no approval needed).

## Decision
Medium finding → ONE fix task 3462ic121a (bounded to ui.css + hubSkeleton test + optional harness capture) and an independent re-review 3462ic121b. The low items are listed in the fix task as optional, so the fix stays small. No product code, tokens, baselines or protected data changed in this review.

## Checks run
- No product commands run (review-only, Must-not-touch src/test/scripts). No app/harness launch: no existing check script captures the transient skeleton, and writing one is outside this task's Owns. The review is honestly untested on screen; the fix task carries the capture.
- Entry tree was dirty (runner-promoted planning files, queue deletions, shots). Not committed. Only this report and the two new queue files are committed.

## Not done / follow-ups
- planning/queue/3462ic121a-FIX-UIREVIEW-UX-speed-budgets-b.md: honour the in-app Reduce motion pref for `ui-pulse` (both classes), test it, capture the transient skeleton in every theme.
- planning/queue/3462ic121b-UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b.md: independent re-review.
