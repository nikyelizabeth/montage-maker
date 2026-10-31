# Specification: editing additions, stable release, Library/protection/setup/help

Saved verbatim from the request of 2026-10-30. Progress is tracked in [../CHECKLIST.md](../CHECKLIST.md) and [../HANDOFF.md](../HANDOFF.md).

---

Extend the existing Montage Maker application with the features below.

IMPORTANT CONTEXT

The app already works. Preserve its existing:
- Montage editor.
- Quick and Advanced modes.
- Flexible scene layouts and up to 64 panels.
- Individual clip editing.
- Live preview.
- Converter and persistent jobs.
- Hardware-aware rendering.
- Recovery.
- Security settings.
- Custom overlays and existing filters.

Inspect the actual implementation first. Extend working systems instead of duplicating them or rewriting unrelated code.

Check functionality, not simply whether a control exists.

DELIVERY ORDER

Phase A:
Complete the editing, audio, effects, splitting, and export additions.

Phase B:
Deliver a verified, packaged stable version I can use immediately.

Phase C:
Implement the optional Library/vault, expanded protection, first-run setup, and application-wide tutorial/help system in separate development work after I explicitly request it.

Plan for all phases now, but STOP after Phase B. Do not implement Phase C yet.

Save this specification in the repository. Maintain a concise checklist and session handoff containing completed work, verification, unresolved issues, and next steps.

==================================================
PHASE A — EDITING AND EXPORT ADDITIONS
==================================================

1. EQUAL-PART EXPORT

Under Export → What to export → Part, preserve manual From/To export and add:
- Single range.
- Split into equal parts.

For equal parts:
- Choose the entire montage or a From/To range.
- Enter any valid positive integer.
- Include shortcuts for 2, 3, 4, and 10.
- Reject counts producing empty parts or exceeding available output frames.
- Show approximate duration per part and output count.
- Provide a collapsible, efficiently rendered list of filenames, boundaries, and durations.

Split by duration, not clip/scene count.

Align boundaries to output frames and distribute remainder frames so parts differ by no more than one frame.

Cover the selected range exactly once without missing or duplicated video frames.

Allow boundaries inside clips, scenes, transitions, overlays, captions, and music.

Preserve original project-time behavior:
- Animation positions.
- Music position.
- Looping scripts.
- Effect state.
- Saved random choices.

Do not restart content at each output part or add boundary fades by default.

Each part must play independently with timestamps starting at zero and synchronized audio. Handle audio sample boundaries and codec padding correctly.

Do not substitute approximate keyframe-only cuts for accurate montage splitting.

Use selected format, codec, dimensions, frame rate, quality, and audio settings.

Use names such as:
Montage_part_001_of_010.mp4

Respect collision handling and preserve sources/project data.

Integrate with persistent jobs:
- Batch and per-part status.
- Bounded concurrency.
- Cache reuse.
- Supported pause/cancel/retry/recovery.
- Validation of completed parts before reuse.
- Temporary output followed by validation and safe finalization.

Do not render the entire montage separately for every part.

Include all parts, retained completed files, and required intermediates in processing/storage estimates.

2. EXPORT ESTIMATES AND STORAGE PREFLIGHT

Reuse and complete the existing estimator.

Show:
- Video playback duration.
- Output resolution, frame rate, format, and encoder.
- Estimated processing-time range.
- Estimated completion time.
- Estimated output size/range.
- Additional temporary/cache storage.
- Peak additional storage.
- Available space on relevant drives.
- Ready / Low space / Insufficient space / Unable to verify.

Distinguish playback duration, processing time, queue waiting time, and completion time.

Use actual available measurements from this computer:
- Hardware and encoder.
- Performance settings.
- Source formats, codecs, dimensions, and media types.
- Output duration/resolution/frame rate/quality.
- Simultaneously active panels.
- Effects, transitions, overlays, text, and audio.
- Valid caches.
- Completed work on resumed jobs.
- Relevant queued workloads.

Model pipeline stages and overlapping work where practical.
Do not assume GPUs accelerate every stage.
Do not predict solely from file count.
Do not present guesses as measurements.

Display confidence and uncertainty.

Offer an optional short cancellable representative sample benchmark when useful. It must not modify source files or the project.

Estimate bitrate-controlled size appropriately.
Use history/sampling and ranges for quality-based encoding.

Calculate actual peak additional storage:
- Outputs.
- New intermediates/caches.
- Staging/finalization copies.
- Completed batch outputs retained during processing.

Group paths by actual filesystem/volume.
Do not count existing caches again as additional space.
Include an explained safety margin.

Recheck space before and during jobs.

When critically low, stop scheduling work and pause/stop safely while preserving valid recovery data.

Never automatically delete originals, finished exports, backups, or recovery information.

Offer explicit cleanup only for safe, unused app-generated caches.

Record lightweight local performance history while respecting privacy/encryption.

Recalculate asynchronously with debouncing and cached metadata. Discard stale results.

Estimate the immutable job snapshot actually exported.

3. COMPACT TOOLBAR ESTIMATE

Add an always-visible compact indicator near Export:
“Est. export: 2–4 min.”

Keep it visible in Quick and Advanced modes without crowding the toolbar.

For narrow windows:
- Shorten to “~2–4 min.”
- Move less-used actions into overflow first.

Use the same estimator as the export dialog.

Reflect current:
- Project edits.
- Scope/range.
- Part count or per-panel outputs.
- Format, resolution, frame rate, quality.
- Encoder/resource settings.
- Cache availability.

Use actual export defaults before explicit settings are selected.

For batches, show total processing time.
Explain waiting time separately.

Show a subtle updating state.
When insufficient data exists, show “Est. export: —.”

Hover/focus details:
- Estimate and confidence.
- Completion time when available.
- Scope/output settings.
- Number of parts.

Clicking opens estimate details without starting export.

Keep full storage details in the export dialog.
Allow a small storage-warning indicator linking to its explanation.

Ensure keyboard access and avoid repeatedly announcing background estimate changes to screen readers.

4. EFFECT SCOPES AND OVERRIDES

Extend the existing effects system.

Support:
- Project defaults.
- Scene overrides.
- Panel-within-scene overrides.
- Clip-instance overrides.
- Multi-selection.

Inheritance:
Project → Scene → Panel in scene → Clip.

Do not assume same-position panels in different scenes share identity.
Offer explicit linking across scenes where appropriate.

Per effect category:
- Inherit.
- Override.
- Off.
- Reset to inherited.

Global changes update inheriting items while preserving overrides.

Show effective settings and their source.
Show mixed values for multi-selection.

Edit timeline instances by default.
“Apply to all occurrences of this source” is a separate explicit action.

5. TRANSITIONS

Retain existing transitions and include:
- Hard Cut.
- Fade through selectable color.
- Dissolve / Crossfade.
- Spiral.
- Pulse Zoom.
- Radial Wipe.
- Breathe.
- Tunnel.
- Luma Wipe.
- Inverse Luma Wipe.

Provide actual previews and descriptions.
For ambiguous names, create clearly described original interpretations rather than claiming exact matching to another app.

Allow:
- One transition.
- Multiple selected transitions as a pool.
- Random choice.
- Ordered cycle.
- Relative selection weights.
- Every boundary.
- Every Nth boundary.
- Probability per eligible boundary.
- Optional avoidance of immediate repeats.
- Duration and applicable direction/intensity/softness/color.

Distinguish occurrence frequency from relative selection weights.
Use Hard Cut where no transition occurs.
Explain that random weights give approximate proportions.

Advanced:
- Select/edit a specific boundary.
- Clip Incoming transition edits the same authoritative boundary.
- Avoid conflicting incoming/outgoing records.
- Manual overrides win over automatic rules.
- Bulk assignment.
- Separate panel transitions from whole-scene/layout transitions.
- Independent or explicitly synchronized panel timing.

Preserve project duration and audio sync.
Handle short clips/insufficient handles through documented clamping or fallback.

6. OVERLAY PRESETS

Extend existing custom GIF/image/video overlays with presets inspired by:
- Hearts.
- Spirals.
- Colors.
- Hypnotique.
- 5D.
- Rainbow.
- Twist.
- Circles.
- Color Rain.
- Old VHS.
- Subtle Lens Flares.

Use original procedural effects or appropriately licensed assets.
Do not extract another app’s assets.
Describe interpretations of ambiguous names.

Keep custom imports.

Targets:
- Whole composition.
- Scene.
- Time range.
- Panel.
- Clip, following clip moves/trims.

Controls:
- Opacity.
- Position, size, rotation, fit.
- Layer order.
- Timing.
- Speed/looping.
- Fade in/out.
- Supported blend modes.
- Applicable colors/intensity.
- Save custom presets.

Modes:
- Single preset.
- Explicit layered combination.
- Random pool with weights/frequency.

Distinguish animation looping, repeated appearances, and per-clip/per-scene selection.

Inheritance:
- Replace inherited.
- Add to inherited.
- Off.
- Visible effective-layer list.

Clearly distinguish a global composited overlay from overlays repeated within panels.

Clip exclusions from global overlays require a supported explicit masking mechanism. Explain limitations rather than pretending a local override removes an already-composited global layer.

7. FILTERS

Retain existing filters and include:
- Sharpen & Contrast.
- Color Boost.
- Sepia.
- Inverted Colors.
- Vignette.
- B&W High Contrast.
- Warm Grade.
- Cool Grade.
- Chromatic Aberration.
- None.

Provide adjustable strengths.

Modes:
- Single.
- Ordered stack.
- Random choice among filters or saved stacks.
- Ordered cycle.

Multiple selection must not ambiguously mean stacking and randomization.

Support all effect scopes and Replace / Append / Off behavior.

Allow:
- Relative weights.
- Probability or every Nth clip.
- Change per clip, scene, or configured interval.
- Avoid immediate repeats.
- Save stack presets.

Default random choices remain stable throughout a clip.

Optional dynamic/Psychedelic mode:
- Configurable interval.
- Per-output-frame option.
- Off by default.
- Clearly labeled rapid flashing.
- Deliberate preview activation, not flashing preset autoplay.

Drive dynamic effects from project time/output frame number, not UI refresh rate.

Separate media filters from final-composition effects so text/overlays are not unintentionally altered.

8. STABLE RANDOMIZATION

Save seeds and resolved choices.

Do not reshuffle when:
- Playing/scrubbing.
- Switching modes.
- Saving/reopening.
- Exporting/resuming.
- Splitting outputs.

Use stable scene/clip/boundary identities.
Unrelated edits must not reshuffle the entire project.

Provide explicit scoped Reshuffle.
Preserve manual overrides by default.
Support undo.

Split exports retain original effect state and timing.

9. EFFECT UI AND PERFORMANCE

Quick:
- Compact collapsible sections.
- Presets.
- Single/random/cycle.
- Strength/frequency.
- Expandable detailed weights.

Advanced:
- Contextual controls.
- Override badges.
- Multi-selection.
- Inherit/reset/off.
- Boundary editing.

Provide hover/focus help and pinned explanations.
Generate preview samples on demand.

Preserve:
- Undo/redo.
- Autosave/security.
- Compatibility.
- Checkpoints.
- Hardware fallback.

Invalidate only affected caches.
Include parameters, effect order, asset versions, timing, and random state in cache keys.

Update estimates when effects change.
Preserve responsiveness with thousands of clips and up to 64 panels.

10. ALWAYS-AVAILABLE MIXER

Add a compact Mixer toolbar button in Quick and Advanced modes.

Open a side panel/popover without changing workspace or stopping playback.

Optional master mute/level indicator may appear if space permits.
Full controls stay in the mixer.

Expose:
- Master.
- Music tracks.
- Panel video-audio groups.
- Narration when present.
- Overlay audio.
- Expandable individual sources.

Controls:
- dB slider/numeric entry.
- Mute/solo.
- Meters.
- Reset.
- Labels.
- Locate in timeline.

Preserve hierarchy:
Clip → Panel/group → Master.
Music clip → Track/group → Master.

Group/master changes must not overwrite individual gains.

Avoid thousands of continuously updating meters.
Virtualize/show relevant channels.

Separate project/export mix from monitor/listening volume.
Monitor volume must never alter exports.

11. EQ AND AUDIO PROCESSING

EQ available for:
- Master.
- Music tracks.
- Panel groups.
- Individual clips.

Provide:
- Basic bass/mid/treble.
- Expandable graphic or parametric controls.
- Flat, Voice Clarity, Bass Boost, Music presets.
- Bypass/reset.
- Output gain.
- Clear target labels.

Basic/advanced EQ views must represent coherent processing, not accidental duplicate EQ.

Offer optional normalization and master limiting with explanations.
Do not enable silently or overwrite manual gains.

Show clipping warnings.
Match preview/export and compensate latency where needed.

Support undo/redo, save/reopen, and existing protection.

12. AUDIO QUALITY

Add Audio quality to video export and audio conversion/splitting.

Quick:
- Compatible presets.

Advanced:
- Supported codec.
- Bitrate/codec-specific quality.
- Sample rate.
- Channels.
- Bit depth where applicable.

Only offer supported container/encoder combinations.

Explain that higher encoding settings do not restore missing source detail.

Keep encoding quality separate from EQ/loudness.
Avoid unnecessary resampling/channel conversion.
Update size/time estimates.

Montage export remains video-only.
Standalone audio output belongs in Convert and Split / Trim.

13. SPLIT / TRIM WORKSPACE

Add top-level Split / Trim for existing video/audio, including finished exports.

Do not require a montage or apply montage settings.

Provide:
- File import/drop.
- Video preview.
- Audio playback/waveform.
- Duration/source details.
- Output destination/naming.

Offer Open in Split / Trim after export.
Do not modify the current montage.

Modes:
A. Equal parts with custom count and 2/3/4/10 shortcuts.
B. Every specified duration; keep shorter final part by default.
C. Manual split markers.
D. Extract From/To ranges, including multiple separate outputs.

Support whole source or selected range.
Readable hours/minutes/seconds/fractions.
Video-frame boundaries where relevant; sample/time boundaries for audio.

Validate empty/out-of-bounds ranges, duplicate markers, and excessive counts.

14. FAST AND PRECISE SPLITTING

Fast / Original quality:
- Stream-copy where compatible.
- Explain keyframe/audio packet limitations.
- Display actual planned boundaries if different from requested ones.

Precise:
- Appropriate encoding for requested frame/sample boundaries.
- Show processing and quality implications.

Do not promise exact cuts and lossless copying when incompatible.
Do not silently move boundaries/change quality.

Preserve original levels by default.
Do not apply montage mixer/effects to finished imported media.

Preserve compatible source container/codecs by default.
Offer supported video and audio-only formats, including MP3, M4A/AAC, WAV, and FLAC where available.

For multiple audio/subtitle streams:
- Show retained streams.
- Allow selection.
- Warn before dropping unsupported streams.
- Adjust retained subtitle timing.

Consistent numbered names.
Preserve originals/collision handling.
No automatic fades.
Optional fades explain re-encoding.

Integrate jobs, recovery, validation, estimates, space checks, and bounded concurrency.

Toolbar estimate becomes Est. split / Est. process for the active workspace.
Preserve montage settings separately.

Stream-copy estimates should reflect disk I/O rather than encoding speeds.

15. DISPLAY TITLES

Allow assigning/renaming music/media titles:
- On adding.
- After placement.
- In lists/properties.
- Through timeline context menus.

Preserve original filenames separately.

Local instance overrides affect only that occurrence.

Display renaming must not move/rename sources, break references, or invalidate caches.

Support search, tooltips, undo/redo, and protected persistence.

Design for future shared Library titles without implementing Library yet.

==================================================
PHASE B — STABLE WORKING RELEASE
==================================================

16. VERIFICATION

Verify:
- Existing Quick/Advanced workflows.
- Save/reopen and undo/redo.
- Real mixed media.
- Large synthetic and representative real projects.
- High panel counts/changing layouts.
- Preview/export agreement.
- Effects scopes and overrides.
- Randomization stability.
- Short transitions.
- Overlay trim/move/split timing.
- Audio routing/EQ/sync/mute/solo.
- Monitor volume isolation.
- Uneven splits/fractional frame rates.
- Split boundaries through active effects.
- Standalone audio/video cuts.
- Variable frame rate and codec padding.
- Available encoders and CPU fallback.
- Cold/warm caches.
- Cancel/retry/recovery.
- Low space/collisions.
- Toolbar scaling/responsiveness.
- Estimated versus actual time/size/peak storage.

Report limitations honestly.
Do not present placeholders as complete.

17. PACKAGED RELEASE

After Phase A:
- Run relevant regression checks.
- Test packaged behavior, not only development mode.
- Produce a versioned installer or portable build.
- Record source commit and release tag.
- Provide release notes and known limitations.

Keep stable and future development separate:
- Separate branch/worktree.
- Distinct development build identity.
- Separate settings/cache/job storage.
- Copied development test projects.
- Backups before migrations.
- No concurrent writes to shared project/job state.
- No silent migrations of stable working data.
- No replacement of stable installation by unfinished builds.

STOP after delivering the stable build and completion report.
Wait for my instruction before implementing Phase C.

==================================================
PHASE C — LIBRARY, PROTECTION, SETUP, AND HELP
PLAN NOW; IMPLEMENT ONLY WHEN REQUESTED
==================================================

18. LIBRARY WORKSPACE

Permanent Library tab:
- All media.
- Nested folders.
- Collections.
- Favorites.
- Finished exports.
- Import files/folders/subfolders.
- Drag-and-drop.
- Search/filter/sort/multi-select.
- Progress/cancel/retry.
- Storage/free-space information.
- Protection indicators.

Use Import, not Upload. Processing stays local unless explicitly chosen otherwise.

Folders define organization/protection.
Collections reference assets without copying or changing protection.

Locked content must not leak through search, favorites, recent items, or All media.

Hide protected filenames/tags/thumbnails.
Neutral labels for locked areas unless users choose visible names.
Explain remaining metadata exposure.

19. PROTECTION MODES

A. Unencrypted:
Plain Library storage; projects may still have separate protection.

B. Mixed:
Unencrypted folders plus encrypted folders using shared credentials or independent passwords.

C. Entire Library encrypted:
All sensitive content/metadata encrypted.
Additional independent subfolder passwords allowed.
No unencrypted exceptions within this Library.
Offer a separate unencrypted destination.

Support verified mode migrations.

Folder options:
- Inherit.
- Shared credentials where applicable.
- Separate password.
- Remove encryption where permitted.

Children cannot weaken parent protection.
Parent unlock must not bypass separate child credentials.

Provide lock/unlock/password-change/auto-lock and Lock all.

Unencrypted folders require Encrypt and lock rather than a cosmetic password prompt.

20. SAFE IMPORT AND CRYPTOGRAPHY

Preserve originals by default.
Show destination, protection, and storage needs.
Explain that encrypted imports do not encrypt external originals.

Transactional bounded-memory import with verification/recovery.
Never automatically delete sources.
Optional source deletion is separate and explicit after verification.

Use maintained libraries, authenticated encryption, appropriate calibrated password KDFs, random data keys, and correct nonce handling.

Use a reviewed chunked large-file design detecting alteration, reordered/missing chunks, and truncation.

Independent protection domains require independent keys.
Normally rewrap keys on password changes.

No plaintext passwords or unprotected persistent keys.
Opaque storage filenames.

Protect:
- Filenames/paths/titles.
- Folder/collection metadata.
- Tags/indexes/fingerprints.
- Thumbnails/proxies/waveforms.
- Relevant job/recovery information.

Document unavoidable exposure.

Security questions cannot be sole protection/recovery.

Recovery keys have explicit domain scope.
Do not silently bypass independent protection.
Explain permanent access loss if all credentials/recovery keys are lost.

Do not promise guaranteed secure erasure from SSDs/backups/synced copies.

21. REFERENCES AND MIGRATIONS

Stable asset IDs across projects/collections.
No persistent temporary decrypted-path references.

Support reusable assets, media pickers, relink, and known project references.

Removing timeline use must not delete assets.
Deletion shows known uses and warns about unindexed projects.

Keep edits nondestructive.

Distinguish move/reference/copy.
Protection follows storage domain, not shortcut location.

Cross-domain migration:
- Explain protection change.
- Confirm meaningful changes.
- Check space.
- Re-encrypt/rewrap appropriately.
- Verify.
- Atomically update references.
- Retain recoverable original until success.

Label unencrypted copies.
Deduplication must not bypass password boundaries.

22. INDIVIDUAL PROJECT PROTECTION

Optional project encryption:
- Protect/lock/unlock.
- Change/remove password.
- Recovery setup.

Protect documents, autosaves, backups, persistent history/recovery, private text/metadata, derived previews, and job snapshots.

Do not leave plaintext autosaves after protection changes.

Project encryption does not automatically protect external sources.
Offer collecting those sources into protected Library storage.

Project and media-folder unlocks remain separate.
Unencrypted projects must not persist plaintext derived caches from protected media.

Any convenience credential linking must be explicit and explain access consequences.

23. LIBRARY TITLES AND DUPLICATES

Library title = shared default.
Project-instance title = local override.
Original filename retained.

Title changes do not invalidate processing caches.

Exact duplicate checks:
- Import.
- Selected folders/collections.
- Accessible Library.
- Project source assets.

Intentional repeated timeline uses are not duplicate-file errors.

Use staged size/metadata filtering and strong content hashes.
Cache/invalidate fingerprints appropriately.
Protect fingerprints.
Do not compare randomized ciphertext for identity.
Do not scan locked areas or expose duplicate relationships.

Show titles, filenames, locations, protection, sizes, known references, and actual reclaimable storage.

Offer keep/skip/reuse/consolidate/explicit removal.
Verify references before deletion.
Never automatically delete originals or merge password domains.

Separate exact duplicates from future visual similarity.

24. LIBRARY VIEWS

Provide:
- Adjustable thumbnail grid.
- Detailed table.
- Compact list.
- Optional date grouping.

Sort:
Title, original filename, dates, type, duration, dimensions, size, preparation state.

Label capture-date fallbacks.

Filter:
Folder/collection, type, favorites/tags, pending/errors, missing sources, duplicates, protection.

Remember preferences.
Virtualize large lists.
Respect locked metadata.

25. BACKGROUND PREPARATION

Reuse existing metadata/thumbnail/waveform/proxy systems.

Persistent states:
Queued → Processing → Ready / Needs attention.

Prepare:
- Actual format/streams.
- Duration/dimensions/frame rate/orientation/audio properties.
- Dates/metadata.
- Thumbnails.
- Relevant waveforms.
- Duplicate fingerprints.
- Unsupported/unreadable detection.
- Useful editing proxies according to policy.

Technical identification is separate from AI recognition.

Permit project use before processing finishes.
Prioritize visible/playing assets.
Show pending states honestly.

Policies:
- Basic.
- Balanced.
- Prepare for editing.
- Pause.

Bounded workers/shared budgets.
Yield resources to playback/export.
Cancel/retry/recovery.

Do not load all originals into memory, convert everything unnecessarily, generate every possible output variant, or pre-apply project effects.

26. CACHE REUSE

Key by asset/source version, parameters, and pipeline version.

Reuse project-independent metadata/thumbnails/waveforms/proxies.

Titles/collections/project assignment do not invalidate.
Source changes do.

Support external relink/reprocess.

Project effects/composition/final encoding require matching complete inputs for reuse.

Show cache sizes/status and safe cleanup.

Encrypt derived caches from protected assets.
Do not share decrypted caches across independent locks.
Pause work when keys are released.

27. ACCESS AND LOCKING

Shared media access for browsing, preview, converter, splitting, and export.

No whole-Library decryption on unlock.
Prefer bounded decryption/local streaming/efficient seeking.

If plaintext staging is required:
- Explain.
- Restrict access.
- Track and clean up lifecycle/crashes.
- Do not claim secure erasure.
- Offer strict mode refusing such operations.

No public endpoints, external thumbnail services, or sensitive logs.

Differentiate:
- UI lock.
- Project lock.
- Folder lock.
- Library lock.
- Lock all.

Cryptographic lock:
- Stops dependent playback.
- Closes streams.
- Clears accessible decrypted previews/caches.
- Safely pauses/stops dependent jobs.
- Releases usable keys/buffers as runtime permits.

Do not claim full lock while jobs retain access keys.
Unrelated jobs may continue.
Require unlock to resume protected work.
Support idle/session/sleep behavior without silent loss.
No unprotected key persistence for recovery.

28. OUTPUT, BACKUP, AND RELOCATION

Destinations:
- External normal file.
- Unencrypted Library.
- Encrypted Library.
- Both when selected.

Show resulting protection.
Require destination unlock.
Validate before deleting staging.

Finished media reusable in projects/Split / Trim.

Store project documents, explaining external sources are not automatically included.
Offer transactional Collect external media.

Encrypted backup/restore preserves independent protection and needed key-wrapping data.

Handle interruptions and validate restores.
Relocation retains original until verified.

No automatic cloud sync or simultaneous multi-device editing in this stage.

29. PROTECTION MANAGEMENT

Do not expand failed-login wipe scopes silently.
New destructive scopes require explicit separate selection.

Audit cache cleanup, project removal, reset, and failed-login handling.

Protection overview:
- Library mode.
- Protected folders/projects.
- Lock states.
- Auto-lock.
- Recovery/backup status.
- Waiting jobs.

Never show passwords/keys.

Use clear states:
Unencrypted / Encrypted—unlocked / Encrypted—locked / Inherited / Separate password required.

Tooltips and expandable explanations.
No exaggerated security claims.

30. FUTURE AI ORGANIZATION

Prepare extensible metadata/job interfaces only.

Do not download models, upload media, or implement full AI yet.

Design for:
- Similarity/near-duplicate grouping.
- Object/scene tags.
- OCR.
- Semantic search.
- Sampled-frame video indexing.
- Suggested collections.

Separate machine metadata from user edits.
Track model/version/confidence/provenance.
Allow correction/rejection/removal.

Suggest organization; do not silently move/delete originals.
Face grouping/identification requires separate opt-in.

Protect indexes/embeddings/tags like source assets.
Local-first, bounded, cancellable, resumable.
Explicit choice for cloud processing.
No fake working AI controls.

31. FIRST-RUN SETUP

Implement this during Phase C, not before the Phase B release.

Provide a short, skippable first-run setup wizard with sensible defaults.

Users must be able to:
- Finish quickly using defaults.
- Skip optional steps.
- Return later through Settings → Setup.
- Change choices later with clear migration consequences.

Do not require encryption, account creation, internet access, or media import to use the app.

Suggested steps:

A. Welcome and workflow
- Briefly explain Quick versus Advanced.
- Choose a preferred starting mode.
- Allow changing it anytime.

B. Default folders
- Projects.
- Finished exports.
- Conversion outputs.
- Split / Trim outputs.
- Library location.
- Temporary/cache location where supported.

Let users reuse one output folder or choose separate ones.

Show actual paths and browse controls.
Validate permissions and available space.
Do not use temporary test directories as permanent defaults.
Avoid overwriting existing files.
Do not silently move existing data when a default changes.
Offer a separate verified migration for existing Library/cache data.

Allow optional favorite source folders.
Adding a favorite folder must not automatically import, encrypt, move, or delete its contents.

C. Protection choices
- Explain UI lock versus project encryption versus media encryption.
- Offer unencrypted, mixed, or fully encrypted Library setup.
- Optional app/UI password.
- Optional default protection for newly created projects.
- Explain that existing projects are unchanged unless explicitly migrated.
- Explain external originals remain unencrypted after encrypted-copy import.
- Provide optional auto-lock settings.
- Make recovery-key setup clear for chosen encrypted areas.

Do not enable failed-attempt wiping by default.
Keep destructive security settings outside the basic setup flow.

Do not silently make one password unlock every independent area.
If offering shared credentials, explain the scope explicitly.

D. Performance and preparation
- Default to the existing Auto performance mode.
- Show detected hardware in a simple summary.
- Reuse existing detection.
- Optional benchmark with skip/cancel.
- Choose Basic, Balanced, or Prepare for editing Library processing.
- Show storage implications without overwhelming detail.

E. Default output preferences
- Choose from supported video presets.
- Default output folder and collision behavior.
- Optional preferred resolution/frame rate.
- Explain that these remain editable per export.

Do not change current projects to match new defaults.

F. Interface and accessibility
- Preferred Quick/Advanced starting view.
- Interface scale where supported.
- Tooltip preference.
- Reduced-motion preference.
- Optional tutorial launch.

G. Summary
- Show selected folders, protection mode, preparation policy, and output defaults.
- Apply changes safely.
- Explain any background work that will start.
- Do not begin an unexpected bulk import/encryption migration.

Wizard requirements:
- Persist completion/progress.
- Handle cancellation/interruption.
- Do not show on every launch.
- Existing users get a brief optional introduction to new features rather than mandatory setup.
- Changes remain accessible through ordinary settings.
- Never persist plaintext credentials in wizard state.

32. PERMANENT TUTORIAL BUTTON

Add a compact, visibly labeled Tutorial button to the top toolbar.

Keep it accessible in Quick/Advanced and all major workspaces.

Clicking opens a tutorial/help panel without discarding work or stopping jobs.

Do not crowd the toolbar with full instructions.
Use compact spacing and responsive layout.
Keep Tutorial accessible at the minimum supported window size.

Provide:
- Getting started.
- Quick montage.
- Advanced editing.
- Layouts/scenes/panels.
- Music and mixer/EQ.
- Effects and local overrides.
- Overlays/titles/scripts.
- Export estimates and equal splits.
- Convert.
- Split / Trim.
- Library organization.
- Encryption, folder/project locks, and recovery.
- Troubleshooting common problems.

Offer short contextual tours for the current page.

Tours should:
- Highlight actual controls.
- Explain one action at a time in plain language.
- Support Next, Back, Skip, Close, and Restart.
- Be keyboard accessible.
- Respect reduced motion.
- Reposition appropriately when panels resize.
- Reveal collapsed controls only when needed and restore the workspace afterward where practical.
- Avoid blocking access to essential job controls.

Do not modify the user’s real project merely to demonstrate a feature.

Offer an optional separate demo project with generated sample media for hands-on learning.
Opening a demo must preserve unsaved work and not overwrite the current project.

Tutorials must match the current UI and implemented features.
Do not teach placeholders as working capabilities.

33. HELP ON EVERY PAGE

Audit every major workspace, dialog, and settings page.

Every interactive control should have useful hover/focus help:
- Buttons.
- Icons.
- Fields.
- Sliders.
- Dropdowns and ambiguous options.
- Presets/layout thumbnails.
- Timeline tools.
- Mixer controls.
- Protection controls.
- Export estimates/statuses.
- Disabled controls, explaining why unavailable.

Explain:
- What it does.
- What it affects.
- Units/range when relevant.
- Whether it changes preview only, export, selected items, or project-wide defaults.

Keep tooltips concise and readable.
Do not simply repeat the control’s label.

For complex features provide an adjacent info button or Help action opening a longer pinned explanation.

Support:
- Mouse hover.
- Keyboard focus.
- Click/tap access to longer help.
- Escape/outside-click dismissal where appropriate.
- Screen-reader labels and descriptions.

Do not rely exclusively on hover.
Do not put essential warnings only in a tooltip.
Do not let tooltips cover the control being adjusted or intercept drag operations.

Use a reasonable configurable delay and allow tooltips to be disabled.
Keep explicit Help/info access available even when hover tooltips are disabled.

Explain noninteractive summaries/statuses where useful; do not attach noisy tooltips to every decorative element.

Implement shared help definitions so controls, tutorials, and documentation stay consistent.

34. PHASE C VERIFICATION

Test:
- All protection modes.
- Nested independent passwords.
- Protected projects referencing multiple domains.
- Locked search/collections/recent items.
- Cross-project reuse.
- Reference removal versus actual deletion.
- Protection migrations.
- Password/recovery changes.
- Duplicates and consolidation.
- Large/interrupted imports.
- Low storage.
- Tampered/reordered/missing/truncated encrypted data.
- Locks during playback/preparation/rendering/conversion/splitting.
- Encrypted output and reuse.
- Backup/restore/relocation.
- Titles and local overrides.
- Cache reuse/invalidation.
- Large-library responsiveness.
- Existing unencrypted workflows.

Audit files, caches, logs, autosaves, jobs, and staging for unintended plaintext or keys.

Measure preparation cost/storage and benefits in a second project.

Include crypto/preparation/migration/staging in relevant estimates.

Setup tests:
- Fresh installation.
- Existing user upgrade.
- Skip/resume/reopen.
- Invalid/unwritable/full locations.
- No unintended import or data movement.
- No plaintext credentials.
- Settings changes without altering existing projects unexpectedly.

Help tests:
- All workspaces/dialogs.
- Keyboard and screen-reader access.
- Narrow windows/display scaling.
- Collapsed panels.
- Disabled controls.
- Reduced motion.
- Tours without real-project mutation.
- Unsaved work preserved when opening demo projects.

Document security model, recovery, temporary-file limitations, and lock semantics.

Automated tests alone are not a security audit.

35. FUTURE PHASE C STAGES

After explicit authorization:
1. Protection/data model and migrations.
2. Library organization/references/titles/views.
3. Preparation/caches/duplicates.
4. Shared-password encrypted folders and access layer.
5. Independent folder passwords and locks.
6. Individual project protection.
7. Whole-Library encryption/migrations.
8. Protected outputs/backups/restore/relocation.
9. First-run setup.
10. Tutorial button, contextual tours, and application-wide help audit.
11. Security review, performance measurements, packaged testing, and regressions.

Final reminder:
Implement Phase A.
Deliver the verified Phase B stable build.
STOP.
Keep Phase C planned until I explicitly ask to begin it.
