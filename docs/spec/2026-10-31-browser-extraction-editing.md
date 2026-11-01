# Specification: browser, extraction, preview editing, windows, text scheduling, security usability, updates (Phase D)

Saved verbatim from the request of 2026-10-31. Progress is tracked in [../CHECKLIST.md](../CHECKLIST.md) and [../HANDOFF.md](../HANDOFF.md).

---

Extend the existing Montage Maker app with the browser, media extraction/conversion, hover previews, detachable windows, repeating text/scripts, and direct preview editing, thumbnails, security usability, background jobs, visual timeline navigation, and update checking described below.

Current baseline: the encrypted media vault is already implemented and is named Library in the app. It is not a future feature. This request is the next phase, extending the working app with browser, extraction/conversion, hover playback, and detachable windows.

Inspect the current code, project instructions, Phase C completion notes, and relevant tests first. Identify the existing Library asset references, encrypted import/export and staging interfaces, protection domains, folder/project locking, background preparation, duplicate detection, setup, and help systems. Verify their actual interfaces and any remaining integration issues without rebuilding Phase C or assuming every checklist item has passed. Preserve existing data formats and protection boundaries; use compatible migrations only when necessary.

First inspect the current implementation. Reuse existing titles, captions, scripts, timeline, undo/redo, Library, conversion, Split/Trim, Jobs, preview, caching, estimates, hardware acceleration, security, and recovery systems. Do not rebuild working features or introduce unrelated changes.

Preserve Quick and Advanced modes and responsiveness with thousands of media items and projects containing up to 64 montage panels. Keep the stable release and its data separate from development so I can continue using it.

1. Browser workspace

Add a Browser tab to the main toolbar.

Include:

* Address/search bar.
* Back, forward, reload, and stop loading.
* Home button.
* Bookmark button.
* Popup-blocked indicator when applicable.
* A collapsible “Media on this page” sidebar.
* Clear loading and error states.
* “Open in external browser.”
* Paste URL and Extract Media actions.
* Multiple tabs and ability to click link open in new tab but inside of overall browser tab also ability to open overall browser tab in another window like a pop up window for easier use.

Allow ordinary browsing and website sign-in where the embedded browser supports it. Explain when a website requires an external browser or does not support embedded sign-in.

Keep the interface compact and consistent with the existing app. Collapse advanced options and keep frequently used actions easy to reach.

2. Browser isolation and permissions

Keep remote website content isolated from the privileged desktop application.

* Remote pages must not access Node.js, arbitrary app APIs, project files, local media, encryption keys, or arbitrary filesystem paths.
* Use supported sandboxing and context isolation.
* Validate navigation, URL schemes, redirects, downloads, filenames, and destination paths.
* Handle website permission requests explicitly.
* Apply the same isolation to popup and detached browser windows.
* Never construct executable commands unsafely from URLs or website content.
* Never expose app credentials, encryption keys, or saved passwords to the extraction process.

Do not silently collect credentials or import cookies from another browser.

If extraction needs the current website session, clearly explain its use and restrict it to the intended operation and destination. Do not log session tokens or passwords.

3. Homepage and startup preferences

Add browser settings for:

* Custom homepage URL.
* “Use current page.”
* “Reset to default.”
* Startup behavior: homepage, blank/new-tab page, or restore previous session.

The Home button should navigate to the configured homepage.

Validate homepage URLs and save these preferences in the existing app settings.

If the Browser tab is protected, require unlocking before loading the homepage or restoring website sessions.

4. Popup blocker

Enable popup blocking by default.

* Block unsolicited new windows and tabs.
* Show a compact indicator when a popup is blocked.
* Offer inspect, allow once, and always allow for this site.
* Support legitimate user-initiated links and sign-in windows.
* Provide per-site exceptions and a way to remove/reset them.
* Route allowed popups through the same isolated browser environment.

Explain that popup blocking is separate from ad blocking and does not guarantee that a website is safe.

5. Bookmarks, browsing history, and remembered sign-ins

Add bookmarks with:

* Bookmark/unbookmark current page.
* Editable title and URL.
* Folders.
* Search.
* Rename, move, and delete.
* Easy access through the browser toolbar or sidebar.

Provide clear preferences for:

* Saving browsing history between sessions.
* Remembering website sign-ins through cookies/site storage.
* Temporary browsing sessions where supported.

Do not promise that temporary browsing leaves no traces outside the app.

Keep these actions separate:

* Clear browsing history.
* Clear cookies and site data.
* Delete saved passwords.
* Delete bookmarks.

Explain that clearing cookies/site data usually signs the user out.

Remembering a website session and saving a password are separate features. Make that distinction understandable.

6. Optional password saving

Offer optional saved-password functionality through a supported, reviewed credential-storage approach.

* Ask before saving or updating credentials.
* Do not save passwords without consent.
* Use established platform-backed or reviewed encrypted credential storage.
* Never store passwords in plaintext settings, logs, history, project files, or ordinary backups.
* Restrict autofill to the correct website origin.
* Do not autofill unrelated websites or untrusted frames.
* Provide a management screen for reviewing entries, updating them, and deleting them.
* Require appropriate reauthentication before revealing or copying passwords.
* Do not expose saved passwords to the media extractor or editor.
* Do not import credentials from another browser without an explicit supported import workflow.

If the browser framework does not provide suitable password management, identify the limitation and propose a secure implementation before adding storage. Do not substitute an insecure custom password database.

7. Browser tab locking through existing security settings

Integrate the Browser tab into the app’s existing security system.

Do not create a separate browser password or independent authentication system.

* Add “Protect Browser tab” alongside existing protection options.
* Use the existing password/authentication and unlock flow.
* Allow locking the Browser tab without locking unrelated workspaces.
* Apply existing automatic-lock settings where appropriate.
* Provide a convenient Lock Browser action.

When locked:

* Hide page content, URLs, page titles, detected-media previews, history, and bookmark details.
* Prevent browsing, extraction, autofill, and access to saved credentials.
* Stop browser audio and playback.
* Cover or close related browser popup and detached windows.
* Suspend or close browser content as appropriate rather than merely placing a visual overlay over active pages.

Preserve remembered sign-ins according to the user’s settings. Locking must not automatically delete cookies, bookmarks, or saved passwords.

Clearly distinguish access locking from encryption of browser-profile data. Do not claim browser data is encrypted merely because the tab is locked.

For active jobs:

* Follow existing security policies.
* Pause jobs that require a locked browser session or protected credentials.
* Independent jobs may continue only when their destination’s protection policy permits.
* Library and folder locking must continue to govern protected destinations.
* Explain whether unlocking resumes or reloads the browser page.

8. “Media on this page” sidebar

Add a collapsible sidebar that identifies potential media from the current page.

Support images, animated GIFs, video, and audio where technically supported.

* Refresh detection after navigation.
* Provide manual Scan/Refresh for dynamic pages.
* Cancel stale scans when navigating away.
* Keep scanning asynchronous and resource-bounded.
* Do not download complete media merely to populate the list.

For each candidate, show available information:

* Thumbnail or type icon.
* Title or filename.
* Media type.
* Dimensions/resolution.
* Duration.
* Available quality versions.
* Estimated size when known.
* Detection/download status.

Where possible:

* Group alternate qualities of the same media.
* Reduce duplicate entries.
* Distinguish media from thumbnails, advertisements, and tracking images.
* Offer filters rather than silently hiding uncertain candidates.

Label uncertain detections honestly. Appearing in the list does not guarantee an item can be downloaded.

Allow:

* Preview.
* Individual selection.
* Multi-selection.
* Select all matching the active filter.
* Download selected.
* Extract & Convert selected.
* Destination selection.
* Optional addition of completed results to the current project.

For videos and audio, allow opening an individual range selector before extraction.

Batch actions should show shared settings and any per-item exceptions. Do not download everything automatically.

9. Media extraction

Support extraction from a pasted URL or detected page media where supported and permitted.

Offer:

* Complete media.
* Selected From/To time range.
* Available source quality.
* Keep original format where possible.
* Extract & Convert.
* Destination selection.
* Optional addition to the current project.

Provide preview and range-selection controls when supported. Explain if preview requires downloading first.

Do not promise that extracting five seconds downloads only five seconds. Use efficient range extraction where possible and explain when a larger download or full source is necessary.

Distinguish:

* Fast extraction: may follow keyframe/packet boundaries.
* Precise extraction: may require decoding and re-encoding.

Show actual or expected boundaries appropriately.

Handle unavailable media, unsupported sources, expired URLs, authentication requirements, and network failures with useful messages.

10. Extract & Convert

Reuse the existing converter and Jobs system.

Workflow:
Choose media → Select whole file or range → Choose format/settings → Choose destination → Start.

Example:
Select 00:12–00:17 from a supported website video and save that five-second section as a GIF, MP4, or MOV.

Offer:

* Keep original format.
* MP4.
* MOV.
* Animated GIF.
* Other existing compatible conversion presets.

Use validated codec/container combinations. Changing a filename extension is not conversion.

Video settings:

* Compatible codec.
* Resolution or original dimensions.
* Frame rate.
* Quality preset.
* Advanced bitrate/quality controls where supported.
* Keep or remove audio.
* Compatible audio settings.

GIF settings:

* Selected duration.
* Dimensions.
* Frame rate.
* Looping.
* Palette/dithering presets or controls.
* Estimated size.
* Clear explanation that GIF has no audio.

Do not impose an arbitrary universal GIF duration limit. Warn about large estimated results and suggest smaller dimensions or lower frame rates. Preserve existing configurable conversion limits.

Offer an optional short sample conversion before a large job.

Use existing hardware-selection and concurrency logic. Do not imply every stage or GIF conversion uses the GPU.

11. Destination selection and encryption

Offer:

* Save to a folder on this computer.
* Import into the existing Library.
* Save both a computer copy and a Library copy.
* Optionally add the result to the current project.

Show the actual destination protection state:

* Encrypted Library/folder: encrypted saved media.
* Unencrypted library/folder: ordinary unencrypted media.
* Ordinary computer folder: ordinary playable file.

Adding media to a project or library does not automatically encrypt the underlying file.

For encrypted destinations:

* Require unlocking.
* Follow existing encryption and key-management rules.
* Protect associated thumbnails, proxies, metadata, source URLs, and recovery information according to the same policy.
* Prefer streaming into encrypted storage where supported.
* Do not leave an extra unencrypted finished copy unless explicitly requested.
* Validate the encrypted import before deleting disposable staging files.
* Respect locking and safely pause/stop dependent jobs.

If conversion or downloading requires plaintext temporary files:

* Disclose this accurately.
* Use the existing Library’s controlled staging locations and cleanup policy.
* Handle success, cancellation, failure, and restart cleanup.
* Do not claim secure erasure or fully encrypted processing when plaintext staging occurs.
* Respect any strict no-plaintext-staging mode by refusing unsupported operations clearly.

When saving both copies, label the ordinary computer copy as unencrypted.

Use stable library asset references when adding results to projects. Never depend on disposable temporary paths.

The encrypted Library already exists. Implement integration with its actual interfaces in this phase; do not defer it as future vault work or introduce a second vault/storage system.

Use the Library name consistently in the UI. Let the user select an existing destination folder and show its effective protection policy, including independent folder locks. Offer the existing folder-creation flow when needed. Preserve the existing distinction between referenced external files and managed copies: an encrypted destination must use the verified encrypted-import flow, not merely register a reference to an unencrypted download.

Reuse Library duplicate checks, titles/tags, metadata extraction, preparation queues, caches, and stable asset IDs. Avoid preparing the same imported media again unnecessarily. Protect source URLs and other sensitive metadata under the destination’s policy; do not persist authentication tokens or signed URL secrets as ordinary provenance.

When a project and destination have different protection policies, use the existing cross-domain reference/copy rules and explanations. Do not silently decrypt, weaken protection, or change the project’s password. If an integration interface needs a small extension, extend the existing system and test it. Report a genuine blocker rather than silently falling back to an unencrypted destination.

12. Jobs, estimates, and recovery

Represent extraction/conversion as one understandable job with stages:

* Detecting.
* Downloading.
* Converting.
* Validating.
* Saving/importing.

Reuse existing:

* Persistent jobs.
* Stage and overall progress.
* Cancellation.
* Retry.
* Supported pause/resume.
* Crash recovery.
* Filename collision handling.
* Resource budgets.
* Disk-space monitoring.

Only advertise resume where the source and processing stage support it. Explain when restarting a download is required.

Show estimates when enough information is available:

* Download size.
* Download time separately from conversion time.
* Conversion time.
* Output size.
* Temporary storage.
* Peak extra storage.
* Free space on affected drives.

Use ranges and Unknown/Calculating states honestly.

Keep the toolbar estimate compact and appropriate to the active task. Returning to the montage should restore the montage export estimate.

Avoid unnecessary repeated downloads and conversions. Reuse safe, valid intermediate results.

Write incomplete outputs to temporary files, validate them, and finalize safely. Never overwrite existing files silently.

Offer Open destination, Add to project, and Open in Split/Trim after completion where applicable.

13. Hover playback for videos and GIFs

Make video and animated GIF thumbnails play on deliberate hover.

Use the shared media-card implementation across:

* Project library.
* Relevant converter/source lists.
* Existing Library views, including encrypted folders when unlocked.
* Detected browser media when a usable preview is available.

Behavior:

* Short hover delay.
* Muted by default.
* Stop when the pointer leaves.
* Stop when the card leaves the visible area.
* Stop when the workspace is hidden or window minimized.
* Return to a representative thumbnail.
* Show compact loading/play indicators.
* Fail gracefully for unavailable previews.

Provide:

* Keyboard-accessible preview.
* Click alternative.
* Setting to disable hover playback.
* Reduced-motion support.
* Explicit full-preview action.

Performance:

* Reuse existing cached previews/proxies.
* Bound simultaneous previews across windows.
* Do not instantiate a player/decoder for every item.
* Cancel stale requests.
* Release playback resources promptly.
* Preserve virtualized scrolling with thousands of items.

Hovering must not alter selection, clip edits, project timing, or project audio settings.

Do not start full remote downloads solely because the pointer crosses a media card. Protected media must respect lock state.

14. Detachable workspace panels

Allow workspace panels to pop out into separate windows where practical:

* Library.
* Preview.
* Timeline.
* Properties.
* Mixer.
* Jobs.
* Browser workspace.

Provide small Pop out and Dock back controls or panel-menu actions.

All windows must share one editing session:

* One authoritative project state.
* Synchronized edits, selections, playhead, and playback.
* One coherent undo/redo history.
* Consistent project switching.
* No conflicting autosaves or duplicate project-file writes.
* Consistent security and locking.

Closing a detached window must not delete media, remove montage panels, or discard edits.

Support:

* Multiple monitors.
* Remembered window size/position.
* Sensible minimum sizes.
* Restoring off-screen windows when monitors disconnect.
* Dock all windows.
* Reset workspace.

Keep Quick mode uncluttered.

15. Individual montage-panel monitor windows

Separately from workspace detachment, allow individual montage panels to open in their own preview windows.

Examples:

* Monitor panel 1 on another display.
* Watch several selected panels alongside the full composition.

Each monitor must:

* Identify its scene and panel.
* Follow the shared playhead.
* Stay synchronized with playback, scrubbing, and edits.
* Show an inactive state when the panel is absent.
* Follow stable panel identity across layout changes.
* Close without deleting the montage panel.

Clearly label whether a monitor shows panel-local content or a crop of the finished composition. Do not silently omit final-composition effects while presenting it as final output.

Use one authoritative audio engine. Additional windows must not duplicate audio or multiply volume.

Avoid independently decoding and rendering the entire project for each monitor. Reuse playback/render resources where supported.

Bound resource use and allow reduced preview quality without changing export quality.

16. Window lifecycle and security

Ensure all detached windows follow existing project and security rules.

Locking protected content must:

* Hide it in every relevant window.
* Clear or replace protected thumbnails/previews.
* Stop affected playback.
* Follow existing buffer/key handling.
* Pause or stop dependent jobs as required.

Handle:

* Main-window closing.
* Project closure/switching.
* Detached-window crashes.
* App restart.
* OS sleep/resume.
* Monitor disconnection.

Prevent orphan playback, duplicate jobs, hidden windows consuming unnecessary resources, and lost edits.

Keep remote browser pages isolated even when displayed in detached windows.

17. Repeating titles, captions, and title cards

Extend the existing text tools rather than creating a separate text system.

Support these scheduling modes:
* Show once at a chosen time or scene.
* Show every X original montage scenes, such as every five scenes.
* Show every X seconds or minutes.
* Repeat continuously within a selected range.
* Stay visible throughout the whole project or selected range.

Provide start/end limits, appearance duration, repeat interval, first-appearance offset, and optional repeat count. Label whether the interval is measured between start times or is a gap after each appearance. Default to start-to-start intervals. Define overlaps explicitly; do not accidentally stack identical repetitions. Offer trim-to-next-appearance or allow overlap.

Let users target the whole composition or selected panels. Panel-scoped text should use stable panel identities and have an explicit policy for scenes where that panel does not exist: hide by default, never silently move it elsewhere.

Distinguish overlay text over existing media from a title card inserted as its own scene. Default overlay scheduling must not change montage length. Before inserting repeating title-card scenes, show the resulting duration and how media, music, and text timing will shift. Count original montage scenes, excluding generated title cards, so scheduling cannot recursively create more cards. Support a card-like overlay appearance when users want the visual effect without inserting time.

Offer edit all repetitions, edit this occurrence, skip this occurrence, and reset an occurrence to the repeating settings. Preserve occurrence overrides using stable identities; explain any conflicts when source scenes are removed or reordered. Recalculate scene-based schedules after scene edits and time-based schedules from their time anchors.

Example: display a caption for three seconds starting every five scenes, or display it for four seconds every thirty seconds.

18. Long scripts across a slideshow

Extend the existing script editor to accept large pasted text and text-file imports. Preserve the original text as an editable source.

Support:
* Fit across the whole slideshow or selected time range.
* By scene: assign paragraphs or blocks to scenes.
* Reading speed: words per minute or seconds per block.
* Scrolling text over the media.
* Manual timing of individual blocks.

Offer splitting by paragraphs, sentences, or a configurable maximum block length. Show a preview of the proposed blocks and schedule before applying. Avoid splitting words unnecessarily and preserve paragraph breaks and Unicode text. Provide search and editing suitable for large scripts without freezing the UI.

Allow multiple independent scripts/text tracks, each with its own scope, timing, position, font, color, size, background, alignment, opacity, and optional fades. Support looping the entire script sequence within a selected range, with a repeat count or repeat-until-end option and optional gap. Clearly distinguish looping a sequence from repeating a single caption.

When the project duration changes, offer automatic refitting or preservation of existing timing. Preserve manual overrides unless the user explicitly resets them. Warn when the chosen schedule makes blocks too short to read; do not silently discard overflow text. Offer extending the schedule, refitting, or deliberately truncating at the range end. Fit-to-duration can weight blocks by text length rather than giving every block equal time.

Here, playing a script means showing its text over the media. Text-to-speech and automatic speech transcription are separate features and are not required by this request.

19. Text and script timeline tracks

Represent titles, captions, scripts, and inserted title cards in the existing timeline. Use dedicated text tracks and expandable script/repetition groups; title-card scenes must also appear in the scene structure.

Allow selection, move, trim, split, duplicate, delete, timing edits, track naming, visibility, and edit locking. Explain that an editing lock is different from password protection.

Show scheduled occurrences without generating thousands of permanent duplicate objects unnecessarily. Keep long scripts and repetition groups collapsible and virtualized. Expanding a group reveals editable blocks/occurrences. Make the timing rule and any local override visible.

Keep timeline selection, preview selection, properties, and script-editor selection synchronized. Editing one occurrence must not unexpectedly change all occurrences. Deleting one occurrence must not delete its source script.

Use the existing undo/redo and autosave mechanisms. One completed drag or bulk scheduling operation should be one coherent undo step, not hundreds of pointer-movement entries. Save and recover text, schedules, overrides, and track structure under the project's existing protection policy.

20. Select and edit panels directly in the preview

Click a montage panel to select the clip visible in that panel at the current playhead, highlight its timeline item, and display relevant properties. Preserve the playhead position. Provide a clear Reveal in timeline action that scrolls the selected clip into view without unexpectedly changing timeline zoom.

Provide actions to edit the current clip, open panel settings, open scene-layout settings, replace media, or open its panel monitor. Clearly label the scope: current clip, panel in this scene, or scene layout. Do not apply a clip adjustment to every clip unless explicitly selected.

Use accurate hit testing for scaled previews, gaps, overlapping layers, custom layouts, and high-DPI displays. Offer a layer picker or select-underneath action when text or overlays cover a panel. During a transition where two clips are visible, let the user choose the incoming or outgoing clip rather than selecting an unrelated item. Empty panels should offer Add media.

Single-click selection must not mutate content. Starting a text edit or transform should pause playback at the current frame. Keyboard navigation and existing timeline selection should remain usable with small panels in a 64-panel layout.

21. Add and edit text directly in the preview

Add an Add Text action. The user can click or drag in the preview to create a text box at the playhead, with a sensible visible duration that can be edited immediately. Creating it must create the corresponding timeline item using the existing text model.

Support:
* Double-click or keyboard action to edit text.
* Drag to reposition.
* Resize the text box separately from changing font size.
* Font, size, color, background, opacity, and alignment controls.
* Snapping to center, edges, guides, and safe areas.
* Whole-composition or selected-panel scope.
* Multiple text boxes, layer ordering, and select-underneath.
* Numeric position/size controls and keyboard nudging.
* Reset position and remove text.

Show selection handles only in the editor, never in exports. Use composition-relative coordinates so placement remains correct across preview sizes, output resolutions, detached windows, and aspect-ratio changes. Make wrapping, font fallback, line spacing, and overflow behavior consistent in preview and export.

Text typing must not trigger global editing shortcuts unintentionally. Escape should leave text editing or cancel an uncommitted transform predictably. Preserve existing imported captions and title-card behavior.

22. Drag media and overlays in the preview

Make these distinct actions understandable:
* Drop media from Library or the project media list onto a panel to replace the current clip, preserving its timing by default.
* Offer an explicit Insert action instead of replacement when desired, showing its effect on timing.
* Drag inside a selected panel in framing mode to pan/reposition media within that panel's bounds.
* Move and resize panels only in a dedicated scene-layout editing mode.
* Drag overlays within their assigned panel or the whole composition.

Show a clear destination highlight and the intended drop operation before committing. Replacing media must not modify or delete the original Library asset. Preserve applicable clip settings; explain how short replacement videos are handled using the existing trim/loop/hold policy. Offer using source duration as an explicit choice.

Honor fit/fill/crop modes, clipping boundaries, aspect ratio, snapping, and overlay layer order. Make transform scope clear and provide reset controls. Apply Library protection rules to drag/drop and block use of locked media. Uncommitted transforms must cancel safely if content locks.

23. Shared behavior for text and preview editing

Quick mode should expose basic text creation, repeat intervals, automatic script fitting, and simple positioning. Advanced mode should expose detailed scheduling, per-occurrence overrides, multiple tracks, and scene-layout editing. Switching modes must preserve all data.

Use one authoritative project/timing model for the main preview, detached previews, timeline, autosave, and export. Apply changes through the existing shared state so edits do not conflict across windows. Selection guides and editor handles must never appear in rendered output.

Ensure partial exports and equal-split exports evaluate text and script timing from the original project's time and scene positions; a part must not restart the script or repeating schedule unless the user explicitly requests that behavior.

Extend the compact export estimator to account for added text rendering and title-card duration through the existing estimation system. Keep long-script processing asynchronous and bounded. Protect script text and rendered text caches under existing project/Library rules; clear protected text from relevant windows when locked.

24. UI and help

Use the existing visual style and shared controls. Extend the existing Tutorial button, contextual tours, help definitions, and application-wide tooltip system for every new workspace and action. Do not create a second tutorial or help system.

Add relevant browser preferences to existing Settings and, where appropriate, the existing setup flow. Existing users must not be forced through first-run setup again. Do not change their Library encryption, passwords, folders, or saved preferences as a side effect of adding the browser.

* Compact primary actions.
* Collapsible advanced settings and media sidebar.
* Clear destination/protection labels.
* Hover and keyboard-focus explanations.
* Explanations for disabled actions.
* Accessible keyboard navigation.
* No expensive recalculation on every pointer movement.
* A persistent Lock control on every app-owned workspace and detached editor/browser/monitor window whenever any lock protection is configured. It must not disappear into an overflow menu at small sizes. Use a compact always-accessible control in fullscreen; hide it only when no lock protection exists. Identify whether it locks the current scope or all protected scopes and offer Lock all conveniently. Locked views expose the appropriate unlock action without exposing content.

Use asynchronous work, debouncing, caching, and stale-result cancellation.

25. Custom thumbnails and preview capture

Extend existing thumbnail/cover handling with a reusable Choose thumbnail action for projects and applicable Library media/finished exports. Make the target explicit: project cover, Library item thumbnail, or export cover where the output format supports it. Never imply an app thumbnail automatically changes how every external player or website displays the exported video.

Allow choosing:
* Any accessible image, GIF frame, or video frame from the app's Library, project media, or completed results.
* A file from the computer through the existing file picker.
* The current frame of an individual montage panel.
* The entire composition at the current preview playhead.

Add Use panel as thumbnail to a panel's preview context menu and panel-monitor controls, plus a visible Capture full preview as thumbnail button. Let users choose a frame from videos/GIFs, crop/reposition it, see the result, apply it, or reset to an automatic thumbnail. Do not change timeline content or timing to set a thumbnail.

Capture rendered media content without editor handles, selection outlines, controls, or unrelated desktop pixels. Label whether a panel capture includes panel-local effects or crops the finished composition. Offer full-composition capture including its visible titles/overlays. Use suitable output resolution rather than a low-quality screenshot of the preview widget.

Use existing managed asset/caching rules so covers survive removal of disposable preview files. Handle missing source references gracefully. Protect custom thumbnails and derived covers according to their target's policy; a thumbnail from protected media must not leak into an unprotected target without the existing explicit cross-domain copy/export flow. Locked items show approved neutral placeholders.

26. Clear Security settings and PIN/password policies

Reorganize existing Security settings into clear groups: App access, Library/folder/project protection, Security-page access, Automatic locking, Decoy access, Background jobs, and Recovery. Use status summaries, simple switches, concise explanations, and collapsible advanced options. Reuse existing authentication/key-management systems; do not replace working encryption or create competing credential stores.

Support configuring both a PIN and a password where compatible with existing protection. Explain their roles and require appropriate current authentication when setting, changing, or removing them. Do not store either in plaintext or expose them in logs.

Offer explicit Security-page access policies:
* Require reauthentication using either configured PIN or password.
* Require the security password only, even when PIN unlock is allowed elsewhere.
* Reuse a still-valid, explicitly authenticated Security-settings session; an ordinary unlocked editor session alone must not enable Security changes.

Security-page entry and editing flow:

Replace the current implicit credential-entry behavior with a clear authentication gate. When the user opens Security, automatically present an Unlock Security settings prompt before enabling changes. Do not expect the user to discover an unlabeled password field or enter a password after attempting ordinary edits.

Offer PIN, password, or master password only when configured and permitted by the selected Security-page policy. Explain which credential is requested and provide a clearly labeled method switch. Authenticate the submitted credential before opening the editable page. Show understandable incorrect-credential and retry-delay feedback. Cancel returns to the previous workspace or a clearly labeled read-only view with an Unlock to edit button.

After successful authentication, open the organized settings page with controls enabled for that credential's permitted scope. Show a compact status such as Security unlocked, the authentication level, and a Lock settings action. Do not require repeatedly typing the same password for every ordinary setting during a valid settings session. Use clear labels, grouped settings, current-value summaries, inline validation, and an explicit Save changes/Cancel flow for staged forms; show confirmation when changes are saved.

Map actions to the existing credential roles and protection domains. A PIN may permit ordinary settings only under the configured policy. A security password or master password may permit higher-tier actions only within its actual authority. Do not assume a master password can unlock independently protected folders or bypass their keys. Password-only page access must not accept a PIN.

For sensitive actions such as changing/removing credentials, weakening protection, changing recovery or decoy configuration, exporting keys, decrypting protected data, or enabling destructive policies, request the required stronger and/or freshly entered credential at the moment of action. Explain why it is needed and which credential qualifies. Preserve other pending edits while the user authenticates. Failed or cancelled authentication must leave the sensitive setting unchanged.

Use a short-lived, scoped Security-settings authorization session managed by the authoritative application process. A renderer flag or visually enabled control is not authorization. Recheck permission for every committed change. Expire this session on app/settings lock, configured inactivity, restart, or relevant credential/policy changes. Opening a detached settings window must use the same authorization rules. Returning to the page may reuse only a still-valid settings session; otherwise prompt again.

If no security credential exists yet, show the existing first-time setup flow rather than demanding a nonexistent password. Require confirmation of newly entered credentials, handle recovery setup through existing rules, and never silently create or remove protection.

Present the correct entry field and a permitted Use password/Use PIN switch. A password-only policy must not silently accept a PIN through another route. Gate sensitive actions at the authoritative application layer, including detached windows and settings shortcuts, not only by hiding controls. Retain scoped recovery through existing recovery mechanisms and explain what recovery can change.

Do not imply a short PIN gives the same offline protection as a strong password. Inspect how quick-unlock credentials access encryption keys. PIN convenience must not introduce a weaker password-equivalent wrapper for protected data or bypass an independently password-protected folder. If quick unlock requires device-backed storage or an already-established session, explain and implement that boundary accurately.

Add optional Require password after the app has remained locked for X minutes/hours. Before the threshold, permitted PIN unlock can work; after it, a real password is required. Include Always require password and disable-this-timeout choices. Define sleep/restart behavior conservatively: do not reset elapsed lock duration to regain PIN access, and require a password if the elapsed state cannot be trusted. This is separate from the idle timeout that initially locks the app.

Password derivation and Argon2id:

Audit the existing password and key-management implementation before changing it. Use Argon2id, through a maintained and reviewed implementation, wherever a user-created password must be converted into a cryptographic key or stored as a password verifier and the existing architecture requires password derivation. Include app/security passwords and independently protected Library folders/projects where applicable. Do not create redundant verifiers or parallel authentication systems.

Use a fresh cryptographically random salt for each independent password-derived credential. Store the algorithm/version, salt, and memory/time/parallelism parameters with the protected record; never store plaintext passwords or derived unlocking keys in ordinary settings or logs. Benchmark parameters on supported hardware and select a documented memory-hard configuration using current authoritative guidance, with bounded resource use and responsive UI. Validate stored parameters before allocating resources so malformed records cannot request unbounded memory or CPU.

Use random data-encryption keys for protected content and password-derived keys to protect/unwrap those keys through the existing authenticated encryption design. Changing a password should securely rewrap the appropriate keys where supported rather than unnecessarily re-encrypting every media file. Preserve existing domain separation, unique-nonce rules, recovery scope, and folder/project isolation.

Argon2id is password derivation, not a replacement for the existing authenticated media encryption. High-entropy recovery keys, unlock files, device keys, and browser credentials must follow their own reviewed handling; do not apply a password hash indiscriminately to every key or secret. Do not hash saved website passwords in a way that makes the intended password-manager retrieval impossible.

A short PIN remains low entropy even with Argon2id. Use the established device-backed/session-bound quick-unlock design and attempt throttling where appropriate; do not introduce a PIN-derived alternate wrapping key that weakens the password protection of a copied Library. Password-only policies must remain password-only. Decoy credential verification must never grant access to real content keys.

If existing data uses a different password derivation scheme, preserve compatibility and assess the actual implementation before migrating. Do not replace salts/parameters or reinterpret old ciphertext in place. Use versioned records, authenticate with the existing credential, create and verify the new protected key record transactionally, and retain recoverability until migration is verified. Never reset passwords, abandon encrypted data, or silently weaken parameters to make migration succeed. Document any platform/dependency limitation and the justified handling rather than claiming Argon2id is active when it is not.

Verify correct/incorrect passwords, unique salts, parameter persistence, tampered records, bounded resource use, password changes, recovery, legacy unlock/migration, folder isolation, and PIN/decoy separation. Report where Argon2id is used, where it is not applicable, the selected parameters and benchmark rationale, and any remaining migration limitations without exposing secrets.

27. Decoy PIN and password

Allow optional decoy PIN and/or decoy password, distinct from real credentials, using the existing security setup and reauthentication rules. Reject ambiguous collisions between real and decoy credentials.

A decoy credential opens the user's chosen harmless view:
* A blank project with no real files or recent-project details.
* A restricted workspace containing only explicitly allowed unprotected content, with protected items hidden entirely rather than listed as locked.

A decoy credential must never unwrap real protection keys, grant access to real projects, reveal password settings, or weaken Library/folder permissions. Decoy settings and changes require real authentication. Real content stays locked across all windows.

Hide protected titles, thumbnails, paths, recent items, search results, jobs, browser sessions, notifications, tooltips, and taskbar previews from the decoy view. Handle background jobs under the chosen lock policy without revealing their details. Do not silently discard unsaved real work, overwrite the real project with the blank decoy, or delete files. Persist any decoy work separately if supported.

Leaving decoy access requires real authentication; back navigation, hotkeys, reopening windows, or restarting must not reveal real content. Explain in setup that this is a privacy workspace, not guaranteed forensic deniability or protection from someone controlling the operating system. No automatic wipe is added by this feature.

28. Automatic project closure and download behavior

Add a separate Close current project after locking option: Never, Immediately, or After X minutes/hours. Optionally allow a separately labeled inactivity trigger. Define whether each trigger closes only the current protected project or all open project sessions.

Before closure, save safely using the existing project protection and recovery rules. If an untitled project needs a destination, configure this ahead of time or create an appropriately protected recovery draft. If saving fails, preserve recoverable work and keep content locked; do not discard changes or claim it was saved.

After automatic closure, unlocking should show the project/home screen and require the user to reopen the project. Do not automatically restore it through window restoration or recent-session logic. Close or clear associated detached windows and panel monitors. Closing a project must not delete its files.

Provide explicit background-download policies for app lock and project closure:
* Pause downloads.
* Continue eligible downloads.
* Stop/cancel when explicitly chosen.

Respect the strongest applicable security policy. A job that needs keys or a browser session that locking revokes must pause or stop safely. Continuing must not silently keep protected content unlocked. If the existing architecture supports scoped background authorization, make it explicit and separate from a full cryptographic lock. Otherwise explain why that job cannot continue while locked.

Keep ordinary hiding/minimizing, locking, project closure, and exiting the app distinct. Resume only where supported; show when a source must restart. Do not silently cancel unrelated jobs.

29. Hidden/background export and completion actions

In the export dialog and Jobs view, add Hide app while exporting. Hide the main window and related app-owned detached windows to a discoverable tray/background state while the job continues. Allow Restore app and Show progress at any time through the tray or reopening the app, without starting a duplicate process/job.

Use a compact optional progress window or privacy-safe tray status. Hide sensitive filenames and previews when locked. If a supported background/tray mechanism is unavailable, use an explicit minimized fallback; never leave an invisible process with no way to restore or stop it.

Hiding alone does not lock the app. Offer a separate lock action and apply the chosen security/job policy honestly if locking would interrupt the export. Handle OS shutdown and interruptions through existing recovery.

Before starting export, offer an understandable completion choice:
* Keep the project open.
* Save and close this project after successful export.
* Ask me when export finishes.

Keep this available from the project/export screen and allow changing it while the job runs. After success, save and close only the project associated with that job; never close another project opened later. If the user edited the project during export, distinguish the exported snapshot from the current project and save current work before closure. A failed/cancelled export must not trigger successful-completion closure.

If multiple exports depend on the project, wait for the relevant jobs or explain how saved snapshots permit closure. Save failures preserve recovery and prevent destructive closure. Prompt after unlocking if completion occurs while locked; do not reveal project details on a lock or decoy screen. Closing a project is not quitting the app.

30. Scalable visual timeline and storyboard navigation

Improve the existing timeline for thousands of scenes and clips, including many panel tracks, without replacing its underlying project model.

Provide:
* Horizontal and vertical scrollbars, trackpad scrolling, and clear mouse-wheel behavior.
* Wheel scrolls tracks vertically; Shift+wheel pans through time; Ctrl+wheel zooms time around the pointer. Show shortcut help and allow adapting these bindings to existing app conventions.
* Visible zoom controls, Fit project, Fit selection, and return-to-playhead actions.
* An overview navigator for rapidly moving across long projects.
* Jump to time, scene number, or selected clip; previous/next scene navigation.
* Collapsible scene/panel groups, resizable track heights, and selectable comfortable thumbnail sizes.
* Search/filter or reveal commands that locate items without silently removing project content.
* Optional playback follow/autoscroll that does not fight manual navigation.

Add a visual timeline mode with image thumbnails and video/GIF filmstrip samples. Keep time scaling accurate; at distant zoom levels aggregate or reduce detail instead of pretending every tiny clip can show a readable image. Load thumbnails only near visible ranges and reuse protected caches. Avoid one decoder per clip or eagerly rendering every frame.

Also provide an optional storyboard/scene-grid view for browsing scenes as visual cards with labels, durations, and relevant media/panel summaries. A compact visual media browser for the selected scene should make its individual clips easy to inspect. Selecting a card/clip reveals it on the timeline; an explicit preview action seeks to it and shows the corresponding composition/panel. Hover previews follow the existing muted, bounded playback policy.

Keep storyboard order, timeline order, preview selection, and properties consistent. Reordering scenes must go through the existing timing and undo system and update repeating text predictably. Preserve Quick mode simplicity while making the detailed timeline available when wanted.

The detached timeline and individual montage-panel pop-out windows are required parts of this prompt, as described earlier. Keep full-composition and panel-monitor windows synchronized with the visual timeline and new editing controls.

31. Version display and update checking in the final stage

Add an About/Updates area showing installed version, build/channel information, and Check for updates. Show latest compatible published version, release notes, last successful check, and clear Up to date / Update available / Unable to check states.

Inspect the existing packaging and release setup first. Use the configured project's actual release source, such as its GitHub Releases, rather than treating every source-code commit as a user update. Do not invent a repository URL or embed a developer's private access token in the app. If the release source is not configured, show that honestly and document the required configuration.

Offer optional automatic checking with a clear preference; keep manual checking available. Separate stable and preview channels and compare versions correctly. Handle offline, rate limits, malformed responses, and incompatible releases without blocking the editor.

Provide an official release/download action. If installing updates inside the app is supported by the existing distribution, use its supported updater, validate authenticity/integrity, and ask before installation/restart. Otherwise provide the verified release download workflow and clear installation guidance; do not create a fake self-updater.

Never install or restart during an active job or unsaved editing without resolving that state. Preserve projects, Library data, protection keys, settings, and recovery information; use tested compatible migrations and the existing backup policy. Update checks must not upload Library contents or encryption keys. Document signing limitations accurately and do not claim checksums alone authenticate a release.

32. Implementation order

Implement in stages:

1. Confirm existing integration interfaces and establish the relevant regression checks; then add hover previews.
2. Extend existing text/script scheduling and timeline tracks, then add direct panel selection, text editing, and media manipulation in the preview.
3. Shared-state detachable workspaces and montage-panel monitors, including the new text/editing interactions.
4. Isolated Browser workspace, homepage, bookmarks, popup blocking, and existing-security integration.
5. Remembered sessions and securely implemented optional password saving.
6. Media detection and selection sidebar.
7. Extraction and Extract & Convert.
8. Complete and verify existing Library destination integration, including encrypted folders, protected metadata, preparation, project references, and lock/recovery behavior. Build these integrations alongside extraction rather than leaving protection until after downloads are implemented.
9. Custom thumbnails and preview captures, plus scalable visual timeline/storyboard navigation.
10. Security settings cleanup, PIN/password reauthentication policies, password-after-lock timeout, decoy access, automatic project closure, and persistent Lock controls.
11. Background download/export policy, hide/restore behavior, and save/close completion actions.
12. In the final stage, version display and update checks, then packaged integration and regression verification.

Inspect existing code before adding dependencies. Avoid unrelated rewrites.

Keep a concise progress checklist, verify each stage, and record completed changes. Continue through authorized work unless a genuine blocker requires input.

33. Verification and delivery

Verify:

* Large-library scrolling and hover playback.
* Bounded decoders and resource release.
* Multi-window editing/playback synchronization.
* Single audio output.
* Undo/redo and autosave across windows.
* Redocking, closing, restoring, and monitor changes.
* Lock coverage across editor/browser windows.
* Homepage and startup behavior.
* Popup blocking and legitimate sign-in flows.
* Bookmark persistence and editing.
* Saved-session behavior after restart.
* Credential save/update/delete and correct-origin autofill.
* Media rescanning, duplicates, alternate qualities, and batch selection.
* Supported/unsupported sources and network failures.
* Fast versus precise range extraction.
* GIF, MP4, and MOV output.
* Filename collisions, insufficient space, and recovery.
* Correct destinations and accurate protection labels.
* Temporary-file handling on success, cancellation, failure, lock, and restart.
* Existing encrypted Library imports and both-copy destinations, including independent folder passwords and strict staging policy.
* Protected source metadata, thumbnails, proxies, job records, and error logs.
* Library duplicate detection, background preparation, stable project references, and cross-domain operations.
* Existing Library/project unlock, recovery, backup, and reopening behavior after these changes.
* New tutorial/help coverage and preservation of existing setup preferences.
* Estimated versus actual time/size.
* Responsiveness while exporting.
* Once/every-N-scenes/every-N-seconds scheduling, repeat ranges, occurrence overrides, and scene reorder/delete behavior.
* Title-card insertion timing and prevention of recursive scheduling.
* Large scripts, text imports, Unicode, text wrapping, reading-speed/fit-to-duration/manual modes, scrolling, multiple scripts, and loop boundaries.
* Collapsed and expanded text tracks, selection synchronization, undo/redo, autosave, protected recovery, and reopening.
* Preview panel selection, reveal in timeline, empty panels, overlapping layers, transitions, and changing scene layouts.
* Direct text creation, typing, drag/resize, snapping, scope, font fallback, and keyboard navigation.
* Media replacement/insertion and framing transforms without modifying Library originals.
* Preview/export agreement for text placement and timing, including partial/equal-split exports, different resolutions/aspect ratios, and detached windows.
* No exported selection handles, duplicate audio, or unauthorized exposure of protected script/media content.

Also verify:
* All thumbnail sources, panel/full-composition capture, missing sources, reset, and protection across destinations.
* Security-page entry prompt, successful/failed/cancelled authentication, first-time setup, enabled editing after authorization, settings-session expiry, and preservation of staged edits.
* Security-page PIN-or-password versus password-only policies, scoped master-password access, action-specific stronger/fresh authentication, password timeout across sleep/restart, and no alternate-route bypass.
* Decoy credential isolation across main/detached windows, recents, search, notifications, browser state, jobs, and restart.
* Immediate/delayed automatic project closure, save failures, recovery, and no unintended reopening after unlock.
* Download behavior on hide, lock, project closure, cancel, and resume, including protected destinations.
* Hide/export/restore without duplicate jobs, progress visibility, and success-only completion actions while editing or switching projects.
* Persistent Lock accessibility at narrow sizes, fullscreen, and detached windows.
* Timeline wheel/trackpad navigation, zoom anchoring, storyboard selection, filmstrip loading, thousands of scenes, and protected thumbnails.
* Update checks for current/newer/incompatible/prerelease versions, offline/error states, authenticity validation where applicable, and preservation of Library/project data.

Test the packaged application as well as the development build.

Deliver a concise summary of completed features, tests, actual source support, limitations, and remaining issues. Preserve the separate stable release and its data.
