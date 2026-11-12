# Platform publishing plan (YouTube / Vimeo / TikTok)
Id: PLAN-platform-publishing. Agent: Claude. Date: 2026-11-11. Planning only: no code, no accounts created.

## Evidence status (read first)
This agent session had no web access. Every platform fact below comes from training knowledge (cutoff mid-2026) and is marked UNVERIFIED. Before any build task, the owner or a research task must re-check each row against the live docs listed under "Sources to re-verify". Limits, quotas and review rules change often. Nothing here is a legal conclusion.

## Principles
1. Local export stays the default and works with no network, no account and no cloud dependency. Publishing is an optional "Publish..." step after an export finishes (or from a finished file). Publishing code is never on the export path.
2. Off until the person enables it per profile (same pattern as the AI provider key in docs/SECURITY.md). Private Browsing windows and locked profiles cannot publish.
3. Publishing uploads the finished exported file only. Protected media and anything derived from it is never uploaded unless the person explicitly picks it in the publish dialog (a confirmation naming the platform).
4. Every publish is an explicit click with a summary (platform, account, title, privacy, file). Never automatic, never scheduled in the background without the app running.

## Accepted formats (UNVERIFIED; re-check)
| Platform | Container / codecs | Limits to verify | Notes for Mirage presets |
|---|---|---|---|
| YouTube (Data API v3 `videos.insert`, resumable upload) | MP4 recommended; MOV, WebM, AVI etc. accepted. H.264 + AAC-LC recommended; HEVC/AV1/VP9 accepted | Default max file 256 GB or 12 h; unverified accounts 15 min cap | Existing H.264/AAC MP4 export is directly usable. No transcode needed. |
| Vimeo (API, tus resumable upload) | MP4 (H.264 + AAC) recommended; many containers accepted | Weekly/total storage quota depends on plan; per-file size cap by plan | Same MP4 export works. Quota errors must be shown clearly. |
| TikTok (Content Posting API: Direct Post or Upload-to-inbox) | MP4/MOV (H.264 recommended) | Duration cap and file size cap vary by account and API version; vertical 9:16 expected | Needs a vertical preset; Mirage landscape exports are valid but display letterboxed. Chunked upload. |

Mirage side: reuse the existing export presets; add no new codec for publishing. Codec licensing posture is unchanged (docs/CODEC-LICENSING.md); publishing does not make H.264/AAC any safer or riskier than local export.

## API approval steps (owner-only actions)
UNVERIFIED; the owner must confirm current requirements.
- YouTube: Google Cloud project, enable YouTube Data API v3, OAuth consent screen. The `youtube.upload` scope is sensitive: Google verification of the OAuth app is required for public use (privacy policy URL, domain verification, demo video of the flow). Until verified, only listed test users (limited count) can authorise and the refresh token may expire after 7 days in "Testing" status. Quota: default 10,000 units/day; an upload costs about 1,600 units (so roughly 6 uploads per day), more needs a quota-extension audit. Videos uploaded by unverified API projects created after July 2020 may be locked private until the project passes a compliance audit.
- Vimeo: developer account, create an app, request scopes (`upload`, `edit`, `private`) as needed. Upload scope on a new app may need Vimeo approval. Users authorise via OAuth 2.0.
- TikTok: TikTok for Developers account, register app, add the Content Posting API product, submit the app for review (demo video, privacy policy, terms, URL verification). Until audited, Direct Post is limited to private visibility and a small number of test users. Review can take weeks and may reject desktop-only or non-commercial apps.

## OWNER checklist (nothing is created by agents)
1. Decide whether to proceed at all, and for which platform first (recommend YouTube: best-documented, resumable, no per-post review beyond OAuth verification).
2. Decide the legal entity/publisher name that appears on the OAuth consent screens (ties to the public-distribution decisions; consent screens are public-facing).
3. Create developer accounts: Google Cloud (YouTube), Vimeo developer, TikTok for Developers. Use an account the owner controls, not a personal login shared with the app.
4. Provide a hosted privacy policy URL and terms URL (needs a public website; not available while distribution is private) and a verified domain where a platform requires it.
5. Complete OAuth app verification / app review for each platform (demo videos, justification text, scope justification). Agents can draft the text and a screen-recorded demo script.
6. Register redirect/loopback settings (see OAuth). Keep client IDs in the repo as public identifiers; client secrets are NOT shipped in a desktop app (use PKCE, no secret, or the platform's installed-app flow).
7. Request quota extension (YouTube) if the beta needs more than about 6 uploads per day per project.
8. Re-verify terms of service and developer policies for each platform at build time and at every release (dated entry in the report).
Owner decisions needed before any implementation task: items 1, 2 and 4. Until then publishing stays unbuilt and unqueued.

## OAuth / user authorisation
- Authorization Code flow with PKCE, system browser (not an embedded webview), loopback redirect `http://127.0.0.1:<random port>/` for Google and Vimeo; TikTok requires a registered redirect URI, so a custom-scheme or a hosted relay page may be needed (verify: this is the one design risk; a hosted relay adds a cloud dependency for publishing only, never for export).
- Least scope: YouTube `youtube.upload` only (no read of the library); Vimeo `upload` + `edit` + `private` as needed; TikTok `video.publish` or `video.upload`.
- The person sees which account was authorised and can disconnect at any time (Settings > Publishing): revoke the token at the provider and delete the local copy.
- No scraping, no password entry, no use of the built-in Browser's saved passwords for platform login.

## Token storage (secure)
- Refresh/access tokens are stored per profile in the profile data folder, sealed with Windows safeStorage/DPAPI, same as the AI provider key (docs/SECURITY.md): the renderer can store or delete a token but never read it back; tokens are never logged, never in project files, backups, exports, crash reports or the security log (fixed vocabulary only: "publish connected/disconnected/failed", no titles or file names).
- All network calls happen in the main process (or a dedicated publish worker), never the renderer. Egress only to the platform's documented hosts; add them to the allowlist and the privacy page.
- When an app lock exists, tokens are additionally wrapped with the app-lock-derived key (like browser-passwords.bin), so they are unreadable while locked.
- Hidden profiles: publishing state is invisible elsewhere (owner decision 2026-11-10 14:52): no recents, counts or menu entries outside that profile.

## Privacy
- Nothing is sent until the person clicks Publish. Telemetry: none. The app sends no analytics about publishing.
- Default visibility in the dialog is the most private option the platform offers (YouTube private/unlisted, Vimeo private, TikTok self only); the person must raise it explicitly.
- Strip or warn about embedded metadata: the exported file may carry project/tool names; offer "remove metadata" (default on for publish).
- Disclosure checkboxes where the platform requires them (YouTube "made for kids", altered/synthetic content; TikTok AI-generated content label and commercial content disclosure). Mirage must set the AI-generated label truthfully when AI-made media is in the project; never default it silently off.
- Data stays inside the privacy docs: add a "Publishing" section to docs/SECURITY.md and the help page when built.

## Failure and resume
- Use each platform's resumable protocol: YouTube resumable upload session (resume from the last confirmed byte after network loss; sessions expire after about a week), Vimeo tus (HEAD to find the offset), TikTok chunked upload with per-chunk retry.
- A publish job is a durable record (job id, platform, file path, session URL/offset, state) under the profile data folder, so a crash or restart offers "Resume publishing" rather than starting over. The exported file is never deleted or moved by publishing.
- Errors are classified and shown in plain words: auth expired (reconnect), quota exceeded (try tomorrow; show when quota resets), file rejected (format/duration/size, with the platform's reason), network (auto retry with backoff, max attempts, then stop), platform processing failure after upload (show link to the platform).
- Never retry a non-idempotent final "publish" call blindly: check the platform's state first to avoid duplicate posts.
- Cancelling is always possible and, where the API allows, discards the partial upload.

## Rate limits (UNVERIFIED)
YouTube: 10,000 units/day per project, upload about 1,600 units; Vimeo: per-minute and per-hour request limits plus plan storage quotas, `X-RateLimit-*` headers; TikTok: per-user daily post caps and per-endpoint rate limits that depend on audit status. Design: a client-side queue (one upload at a time per platform), honour `Retry-After`, surface remaining quota where the API exposes it, never loop on a 429. Limits are per developer project, so a beta with many testers shares one quota (owner may need extension requests).

## Terms and policy risks to track
- Developer terms forbid circumventing quotas, using multiple projects to multiply quota, caching or storing data beyond what is allowed, and require deleting data when a user revokes access. The YouTube API Services Terms and Developer Policies require a privacy policy and prohibit sending users' data to third parties; the TikTok terms restrict apps that only aggregate/auto-post and require that the user explicitly consents to each post and sees the platform's content preview.
- TikTok historically requires showing creator info and privacy options in the app and prohibits promotional watermarks; Mirage must not add watermarks.
- Platforms may revoke API access; the feature must degrade gracefully (publish disabled, export unaffected).
- Region/legal: some platforms restrict API use by region; account bans are possible for policy violations by users, not by the app.
All of the above must be re-read from live terms before building (dated entry in the build task's report).

## Proposed implementation shape (for a later task, not queued here)
- Module: `src/main/publish/` with a provider interface (`authorize`, `upload(file, metadata, onProgress)`, `resume(job)`, `revoke`), one provider per platform, a job store and a token vault; no dependency from export code on it; command registered through `src/shared/commands.ts` ("Publish...") and a Settings > Publishing page.
- Tests: token never readable by the renderer, token absent from logs/projects/backups, resume after simulated network cut, no network call when disabled, locked profile and Private Browsing refuse, provider fakes for quota/auth errors.
- Staged: (1) YouTube private-upload only, behind a feature flag, once the owner finishes steps 1-5; (2) Vimeo; (3) TikTok after its app review.

## Sources to re-verify (all UNVERIFIED here)
- developers.google.com/youtube/v3/guides/uploading_a_video; .../v3/determine_quota_cost; .../v3/guides/authentication; support.google.com/youtube/answer/1722171 (recommended formats); YouTube API Services Terms of Service and Developer Policies.
- developer.vimeo.com/api/upload/videos; developer.vimeo.com/api/authentication; Vimeo API Terms.
- developers.tiktok.com/doc/content-posting-api-get-started; .../content-sharing-guidelines; TikTok Developer Terms and app review guidelines.
- Electron safeStorage docs (token sealing).

## Not done
- No live verification of any platform fact (no web access this session).
- No owner decisions taken; nothing built, no accounts created.
