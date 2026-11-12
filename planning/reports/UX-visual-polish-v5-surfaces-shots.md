# UX-visual-polish-v5-surfaces-shots
Agent: cursor
Result: done

## Journey status
Home (Recent with real fixture covers) → Player (4-item queue with chapter stripes + stage glow) → Browser Private window (Private Browsing badge + accent tab edge) all open without crash in the harness. No journey regression.

## What / why
Finish cp4 of UX-visual-polish-v5-surfaces: evidence shots in every theme, fix in-scope gaps found from metrics, defer video-sampled glow and Browser hover waveform.

## Commits
See Output / git log for this task (subjects end with `(cursor)`).

## Checkpoints
1. **Harness all themes** — `planning/app/checks/ux-v5-surfaces-shots.mjs` via `planning/hw.ps1 check …`. **21/21 PASS**, `fails: 0`. Shots under `planning/app/shots/v5-surfaces/`:
   - `home-{mirage,studio,hardware,light,gray,pink,hc}-1440x900.png`
   - `player-{…}-1440x900.png` (queue stripes + stage glow asserted)
   - `browser-private-{…}-1440x900.png` (Private tab inset edge asserted)
   Side-by-sides: `planning/reports/fidelity/v5-{home,player,browser-private}-mirage-sbs.png` (`npm run fidelity:compose`).
2. **In-scope fix** — Player stripe 2 used missing `--success` (fell back to `--text`, so stripes 1 and 2 matched). Changed to `--ok`. Re-ran harness: `stripeVariety: 4` in every theme. Home already had **8 real thumbs / 0 blanks** (no fake covers).
3. **Deferred** — Player ambient glow sampled from the video frame; Browser hover waveform on page media cards. Static accent glow and Private tab edge remain. No shared component exists for either without new architecture.

## Difference table (board vs Mirage app shot; Read both images)

### Home (`HomeV5.png` vs `home-mirage-1440x900.png`)
| Element | Board | App | Fixed / MISSING |
|---|---|---|---|
| Brand + Home tab row | A1 lockup, Home active | A1 lockup, Home active | OK |
| Daypart / backdrop | Dusk customizing banner | `data-daypart=morning` tint (token color-mix) | OK (prior surfaces work) |
| Continue / hero card | Large continue + waveform | Greeting + clock; Create row | Intentional product layout (INDEX target is HomeV7 for shell; V5 used as task asked) |
| Recent project frames | Photo covers | 8 real fixture thumbs, 0 blanks | OK (verified) |
| Create types | Music/Combined/Video/Live/Image/Document | Music / Music Video / Video / Open | Out of scope (product) |
| Right rail jobs/templates | Busy jobs + template cards | Empty jobs + planned templates note | Out of scope |

### Player (`PlayerV5.png` vs `player-mirage-1440x900.png`)
| Element | Board | App | Fixed / MISSING |
|---|---|---|---|
| Queue chapter colours | Multi-colour chapters / list accents | 4 distinct left stripes (`--accent` mixes with text/ok/warn/danger) | Fixed (`--success`→`--ok`) |
| Ambient glow around picture | Soft picture-derived halo | Static accent inset `box-shadow` on `.player-stage` | Deferred (video sample) |
| Playlist panel | Right playlist | Right playlist, 4 items, Queue pressed | OK |
| A/B compare, loupe, comments, loudness | Present on board | Compare control present; loupe/comments/loudness not in this pass | Out of scope / later polish |
| Transport | Full chapter bar + waveform | Standard player transport | Out of scope |

### Browser Private (`BrowserV5.png` vs `browser-private-mirage-1440x900.png`)
| Element | Board | App | Fixed / MISSING |
|---|---|---|---|
| Private tab accent top edge | Accent on Private tab | `box-shadow: inset 0 3px 0 var(--accent-2)` + strip `border-bottom: 2px solid var(--accent)`; harness `edge:true` all 7 themes | OK |
| Private Browsing badge | In address bar | Badge present | OK |
| Page media + hover waveform | Wave cards with Preview | Empty private page (Google URL, no media panel content in shot) | Deferred (hover waveform) |
| Research board / downloads | Present on board | Not in empty private window | Out of scope |

## Tests (verbatim)
- `npm run typecheck` — exit 0
- `node --import ./test/ts-hooks.mjs --test test/appearance.test.ts` — tests 18, pass 18, fail 0
- Harness (after stripe fix): `fails: 0`, `shotCount: 21`; player `stripeVariety: 4` every theme; browser-private `edge: true` every theme
- `npm run build` — electron-vite build succeeded (before re-shot)
- `npm test` — tests 3132, pass 3130, fail 1, skipped 1. Failure is pre-existing and unrelated to this CSS/harness change:
  - `test/models.test.ts` — `huge body without content-length stops at the expected size` — `AssertionError: server was cut off early` (re-run of `test/models.test.ts` alone: same fail 1)

## Dirty at entry (not committed)
Large unrelated dirty tree (planning shots/queue deletions/STATE from other agents). Listed per CURRENT-RULES; only Owns paths for this task were staged.

## Follow-ups
- Video-sampled Player glow + Browser hover waveform → visual polish v5 hold (review-loop cap; no new UIREVIEW chain).
- Manager: no UIREVIEW queued (task Manager decisions / review-loop cap).
