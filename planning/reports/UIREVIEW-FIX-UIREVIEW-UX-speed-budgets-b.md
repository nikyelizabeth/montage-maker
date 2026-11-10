# UIREVIEW-FIX-UIREVIEW-UX-speed-budgets-b

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium, 4 low notes, 1 new low). No fix task queued. Manager owns SIGNOFF; no sign-off inferred.

Journey status: Home → Recent → open project unchanged. The Recent card is still a working Open button while its cover loads; no journey stage regressed.

## Scope reviewed
Fix commit 9f525316 (3462ic121a): `src/renderer/src/ui/ui.css:493-520`, `src/renderer/src/components/lazyViews.tsx` (padding token), `test/hubSkeleton.test.ts`, harness `planning/app/checks/ux-skeleton-shots.mjs`, result `planning/app/shots/ux-skeleton-result.json`, 9 `ux-skeleton-*` shots. Reviewer did not build this change.

## Evidence: seen on screen vs code-only
**Seen (images opened with Read by this reviewer):** HomeV7.png, HomeCompact.png (boards; neither draws a loading state), and ux-skeleton-{mirage,studio,hardware,light,gray,pink,hc}-1440.png, ux-skeleton-mirage-1366.png, ux-skeleton-blank-loaded-1440.png.
- Every theme: the skeleton tile fills the Recent cover frame; the "Video" chip and favourite star stay readable on top of it; card name/meta under it unchanged; nothing clipped. Light: pale tile on light card, visible. High contrast: card border and star outline strong, tile dark.
- 1366x768: Home fits, Recent card and side column not clipped, status bar visible above the taskbar line.
- Studio and Hardware skins render Home the same as Mirage (skins only change studio areas; not caused by this fix).
- Mid-pulse skeleton (mirage-1440) vs loaded blank tile (blank-loaded-1440): nearly the same on screen.

**Measured in the running app (builder's harness JSON, not seen as pixels):** Windows reduced motion = false on the test PC.
| In-app pref | data-reduce-motion | Recent tile animation | `.ui-skeleton-line` | running anims |
|---|---|---|---|---|
| On | true | none | none | 0 |
| Off | false | ui-pulse | ui-pulse | 1 |
| Follow Windows | absent | ui-pulse | — | 1 |

**Code-only (this reviewer):**
- `ui.css:517-520` `:root[data-reduce-motion='true'] .ui-skeleton-line, … .hub-recent-loading { animation: none }`: specificity (0,3,0) beats the base rules (0,1,0) at 500/508. Fixes the earlier medium for app pref On.
- `ui.css:511-516` media rule scoped `:root:not([data-reduce-motion='false'])`: Windows reduce + Follow → none; Windows reduce + On → none (both rules).
- Windows reduce + app **Off**: this file now lets the pulse run, but the older global rule `styles.css:7452-7460` (`@media (prefers-reduced-motion: reduce) :root:not([data-motion='full']) * { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important }`) still collapses it unless the separate setup pref `ui.motion` = `full` (`App.tsx:737-741`). So Accessibility "Reduce motion: Off" does not fully override Windows. Fails toward less motion (accessibility-safe); the two motion prefs (`ui.motion` vs `appearance.reduceMotion`) predate this fix. **New low**, note only.
- `test/hubSkeleton.test.ts:18-30` asserts both selectors by regex on ui.css; it does not cover the styles.css global rule or computed style. `:32-38` asserts lazyViews has no inline style/raw px and `.ui-view-loading { padding: var(--space-6) }`.

**Untested (nobody saw it):** Windows reduced motion = on (any pref), the lazy-view fallback (Music/Convert/Split) on screen, 125/150/200% scale, keyboard focus when a lazy view swaps in, the real (non-forced) loading transition — the harness forced the `hub-recent-loading` class and paused the animation via CDP; the real slow cover read was not delayed.

## Visual table (board HomeV7 / HomeCompact vs app, skeleton scope)
| Element | Board | App | Difference | Severity | Verdict |
|---|---|---|---|---|---|
| Recent cover while loading | No loading state drawn | Tile in the cover frame, same size, chip + star on top, 7 themes | Flexible-tier addition, no layout shift | none | PASS (seen) |
| Recent cover loaded, no cover image (earlier low) | Coloured/photo cover | Flat dark panel tile (`background-image: none`), seen in blank-loaded-1440 | Earlier "near-black frame" explained: it is the loaded blank tile, not a broken gradient | low | PASS (resolved) |
| Skeleton vs loaded blank contrast | n/a | Almost identical on dark themes at mid-pulse | Loading state hard to tell from "no cover" | low | PASS with note |
| Lazy-view fallback padding (earlier low) | No board | `className="ui-view-loading"`, `padding: var(--space-6)` | Raw px removed | none | PASS (code + test; not seen) |
| Small window 1366x768 | HomeCompact | Fits, nothing clipped | Rest of Home differs from board: other Home fidelity tasks | none (scope) | PASS (seen) |

## Usability table
| Check | Finding | Severity | Verdict |
|---|---|---|---|
| Reduce motion (earlier medium) | App pref On stops both skeleton pulses with Windows animations on (measured: anims 0). Follow + Windows reduce stops it (code). | none | PASS |
| Reduce motion Off + Windows reduce | Global styles.css rule still shortens the pulse unless `ui.motion = full`; "Off" not a full override | low (safe direction) | note |
| Keyboard / focus (earlier low) | No new focusable; lazy fallback focus loss still not observed | low | untested |
| Never-ending loading (earlier low) | No timeout; manager accepted as note | low | note (accepted) |
| Re-pulse after open/lock (earlier low) | Unchanged; manager accepted as note | low | note (accepted) |
| Screen reader | Recent tile `aria-hidden`, lazy fallback `role="status"` + label | none | PASS |
| Duplicates / look-alikes / tiers / Ctrl K | No new controls or commands | none | PASS |
| Honest UI | Card stays a real Open button while loading | none | PASS |

Earlier findings (1 medium, 5 low) — all have a verdict: medium Reduce motion → PASS; low raw padding → PASS; low dark loaded frame → PASS (explained); low keyboard/focus → untested; low pulse-forever → accepted note; low re-pulse → accepted note.

## Decision
No high or medium left → no fix task 3462ic121b1a / review 3462ic121b1b. Optional polish for the manager (not queued; review-loop cap says further items go to queue-hold): unify the two motion prefs so Accessibility "Off" also lifts the global styles.css collapse; make the loading tile visibly differ from the loaded blank tile on dark themes.

## Checks run
- No commands beyond reading code/images and `git show --stat 9f525316`. No app launch: the builder's shots and JSON covered every theme + 1366; the remaining gap (Windows reduced motion on) cannot be set from the harness without changing OS settings.
- Entry tree was dirty (runner/previous-session planning files, shots). Only this report is committed.
