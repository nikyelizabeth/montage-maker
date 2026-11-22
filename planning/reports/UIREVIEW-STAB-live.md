# UIREVIEW-STAB-live

Agent: cursor  
Lane: B (promoted into lane A `CODEX-TASK.md`)  
Release: 1.7.4  
Depends: STAB-live-residue  
Builder report: `planning/reports/STAB-live-residue.md`  
Prior: `UIREVIEW-LIVE-privacy-2`, `UIREVIEW-LIVE-templates`, `UIREVIEW-LIVE-browser`, `UIREVIEW-BC-chat-alerts`, `POLISH-LIVE-privacy-notify-warn`  
Verdict: **PASS** (0 critical / 0 high / 0 medium; 3 low)  
Result: done

Independent residue review of Live: privacy notify-warn tone, templates help → `?`, browser honesty badge, help-index Chat link. Product code not changed. Owns: this report only (+ FIX Id naming for manager if needed).

## Scope

Confirm STAB-live-residue cleared the named mediums / honesty items:

1. Notify-warn as calm warn Notice (not red ErrorNotice / “Something went wrong”)
2. Templates multi-sentence hint moved behind `?` (`live-template-help`)
3. Browser badge honesty while paint is dry-run (`Authorized · placeholder`)
4. Help index Chat and alerts → `chat.md`
5. Themes: Mirage + at least one other for touched screens
6. No new Live features snuck in during residue

## Shots / boards / docs Read (every listed PNG via Read)

| File | Notes from Read |
|---|---|
| `planning/app/shots/live-templates-mirage-1366x768.png` | Countdown applied; Apply template; **no** always-visible multi-sentence hint under Apply |
| `planning/app/shots/live-templates-light-1366x768.png` | Same; Light readable; small **?** under Apply |
| `planning/app/shots/live-templates-hc-1366x768.png` | Same chrome; HC readable; no always-visible hint paragraph |
| `planning/app/shots/live-browser-mirage-1366x768.png` | Overlay URL + Authorize / Revoke; badge **Authorized · placeholder** (neutral) |
| `planning/app/shots/live-browser-light-1366x768.png` | Light: same honesty badge |
| `planning/app/shots/live-browser-hc-1366x768.png` | HC: same honesty badge; templates `?` also visible in Scenes column |
| `planning/app/shots/live-privacy-notify-warn-mirage-1366x768.png` | Recording; yellow/warn Notice with quiet-mode copy; **no** “Something went wrong” |
| `docs/help/live/README.md` | `## Chat and alerts` → `[Chat and alerts](chat.md)` present |

Code Read (residue claims): `LiveWorkspace.tsx` — `Notice tone="warn" testId="live-notify-warn"`; `Popover` `testId="live-template-help"`; browser `Badge tone="neutral">Authorized · placeholder` with title about placeholder paint.

Builder harness claim (not re-run this session): STAB-live-residue `live-templates-ui` + `live-browser-ui` ALL PASS after rebuild.

## Residue checklist

| Prior item | Expected after STAB / polish | App evidence | Status |
|---|---|---|---|
| UIREVIEW-LIVE-privacy-2 M5 notify-warn as ErrorNotice | Calm `Notice` warn | Shot: yellow warn banner + quiet-mode body; code `tone="warn"`; POLISH report | **cleared** |
| UIREVIEW-LIVE-templates medium always-visible hint | Help behind `?` | Mirage/Light/HC templates shots: no multi-sentence body under Apply; Light + browser-HC show `?`; code Popover | **cleared** |
| UIREVIEW-LIVE-browser medium Authorized while dry-run | Honest badge | Mirage/Light/HC browser shots: **Authorized · placeholder**; code neutral Badge + title | **cleared** |
| UIREVIEW-LIVE-browser medium protected-denial shot | ErrorNotice proof in protected profile | Still absent; STAB deferred (needs protected-profile harness hook); refuse path unchanged in policy | **MISSING** (evidence; not an app defect this loop) |
| UIREVIEW-BC-chat-alerts M3 help index Chat link | README hub link | `docs/help/live/README.md` Chat and alerts → `chat.md` | **cleared** |
| REVIEW-1.7.0 Go Live packaged but unreachable | Build-time exclusion optional | Still flag-dark / unreachable when packaged; STAB deferred to manager | **deferred** (not UI FIX) |
| Themes Mirage + one other | Touched screens | Templates + browser: Mirage + Light + HC | **ok** |
| No new Live features | Residue = help/`?` + badge honesty | Same Live workspace chrome; no new Go Live / RTMP / chat services claimed | **ok** |

## Standing chrome (owner rules)

| Rule | App | OK? |
|---|---|---|
| Menu File Edit View Media AI Tools Window Help | Gallery crop (`MM_TEST_GALLERY=live`) — full menu row not in these Live shots | low evidence (gallery crop; prior Live reviews same) |
| Music Video naming | Not on Live gallery crop | n/a |
| Help-text-out-of-the-way | Templates use `?`; filters still have short always-visible filter blurb (pre-existing; out of residue Goal) | ok for Goal |
| Honest UI | Browser placeholder badge; chat “No chat services available in this build”; notify-warn is warn not error | ok |
| No “incognito” | Not present | ok |

## Difference table

| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| L1 | Protected-profile Authorize denial shot | Mirage (+ ideally Light/HC) ErrorNotice with refuse copy | No harness PNG | STAB deferred: needs protected-profile harness hook | low (evidence) |
| L2 | Privacy notify-warn Mirage left column | Match post-templates Scenes chrome (`?` only) | Notify-warn PNG still shows older always-visible templates paragraph | Stale region in privacy shot; templates were re-shot separately | low |
| L3 | Themes beyond Mirage/Light/HC for templates/browser | All-themes preference | Studio/Hardware/Gray/Pink not in residue shot set | Preference / polish | low |

**No high/medium differences** for the residue Goal (templates help rule, browser honesty badge, notify-warn tone, Chat help link are cleared in current evidence).

## Usability table

| Check | Finding | Severity |
|---|---|---|
| Duplicate controls | Authorize remains after grant (re-auth); not look-alike “Connected” | ok |
| Next step | Templates: pick → Apply → Undo; Browser: URL → Authorize → Revoke | ok |
| Honest UI | Placeholder badge + chat honesty + warn Notice (not fake failure) | ok |
| Help discoverability | Templates `?`; help index Chat link present | ok |
| 1366×768 | Controls wrap; Mirage/Light/HC readable | ok |
| Protected denial UX | Code path exists; no shot | low (L1) |
| New feature sneak-in | None vs prior Live workspace | ok |

## Review-loop / FIX Ids

None. Verdict PASS with lows only — do **not** open a FIX round for L1–L3 (review-loop cap; STAB already deferred protected-denial evidence and packaged Go Live exclusion).

| Id | Role |
|---|---|
| — | No FIX. If manager wants protected-denial harness evidence later, name e.g. `1600b21a-FIX-STAB-live-protected-denial-shot` (evidence / harness only) |

## Verdict

**PASS.** Live residue Goal items are cleared: notify-warn is a warn Notice (not red ErrorNotice); templates always-visible hint is gone in Mirage/Light/HC shots with `?` help; browser shows **Authorized · placeholder** in Mirage/Light/HC; help index links Chat. Remaining gaps are deferred evidence (protected denial, stale privacy-shot templates column, extra themes) — lows only, no FIX round.

## Entry note

`git status` dirty on entry (large pre-existing planning/shots/checks/reports/queue deletes and untracked tmp files). Those paths were **not** committed. Only Owns: this report + STATE/Status on `planning/CODEX-TASK.md` + one `CODEX-LOG.md` line + `planning/CODEX-REPORT.md`.
