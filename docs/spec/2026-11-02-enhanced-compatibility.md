# Enhanced Compatibility (media extraction)

Part of D7 hardening. Code: `src/shared/extractCompat.ts` (pure rules and wording, `test/extractCompat.test.ts`), `src/main/extract.ts` (applies them), setting in the Browser settings panel ("Media extraction", `BrowserPrefs.extractCompat`).

## Purpose
Some websites serve legitimate, user-authorised media in ways that are slow, labelled oddly or written sloppily. **Standard** (default) reads what a site sends strictly and quickly. **Enhanced Compatibility** is an opt-in that is more patient and tolerant when *reading* what the site sends. It never widens what the app is allowed to fetch.

## What the mode changes (`COMPAT_RULES`, one table, same keys in both modes)
| Rule | Standard | Enhanced |
| --- | --- | --- |
| Wait for a response head (`headerMs`) and for data to keep arriving (`stallMs`) | 60 s | 180 s |
| Retries for temporary failures (network error, timeout, 429, 5xx), with 1/2/4 s back-off (`retries`) | 0 | 3 |
| Nested playlists followed (`hlsDepth`) | 3 | 5 |
| Unusual content type (not video/audio/image, not a web page or data) (`sniffTypes`) | refused | read on; accepted only if the first bytes are a known media container (`sniffMedia`) |
| Playlist reading (`tolerantParsing`) | strict | byte-order mark, blank lines, bare CR line ends tolerated |
| Segment and key addresses (`alternateUrlForms`) | as written | quotes, backslashes and spaces around/inside are normalised |

The mode is read when a download starts and applies to that whole extraction; the Jobs entry says when Enhanced is on. Standard also gained stall/header timeouts (previously none), a clear change for both modes.

## What no mode changes (`HARD_GUARDS`, shown in the UI)
These are not parameters of any function: `fetchable`, `isPrivateAddress`, the session request guard (`setRequestGuard`), the connection check (`setConnectGuard`), the HLS DRM/live refusals and the cookie isolation take no mode, so a mode cannot reach them.
- Certificates are always validated (no `certificate-error` handler; the Browser session is untouched).
- Local/private/link-local addresses and names, credentials in addresses and non-web schemes are refused; every redirect hop passes the guard; the address a connection really reached is checked again (DNS rebinding).
- DRM (SAMPLE-AES, non-identity KEYFORMAT, session keys), live streams, DASH and protected media are refused.
- No paywall, sign-in, "no download" or expired/signed-link workaround: a refusal by the website ends the attempt (no extra headers, no cookie handling beyond the Browser session's own).
- Cookies are never read or copied; encrypted Library destinations and staging rules are unchanged; no address or secret in logs, messages or the saved job list.

## Diagnostics
Every failure has a code (`FailureCode`) mapped by `describeFailure` to *what happened*, *what to try* and whether Enhanced could plausibly help (shown only while Standard is on). Each item keeps a short list of what was tried (`tried`, no addresses): request made, content type seen, playlist levels followed, retries, how it ended. The Jobs panel shows it under a failed item ("What was tried"). Codes where Enhanced cannot help (DRM, live, local address, sign-in refusal, web page instead of media, DASH) never suggest it.

## Not done (deferred)
Separate HLS audio renditions and static DASH (two downloads muxed with FFmpeg), From/To range selection, and a limit on redirect hops (Chromium follows them; only the per-hop guard is ours). See HANDOFF.
