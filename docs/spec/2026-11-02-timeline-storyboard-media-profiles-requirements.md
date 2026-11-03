# Montage Maker — Complete Timeline, Storyboard, Media Organization & Multi-User Improvement Plan

I want to implement a comprehensive set of usability and organizational improvements to Montage Maker.

Please consolidate these requirements into the existing development plan, inspect the current implementations, identify what is already built, and implement the missing functionality in the appropriate stages.

**Important:** Do not interrupt currently running agents, overwrite uncommitted changes, or disrupt the development roadmap.



Timeline and Storyboard improvements should be scheduled at the nearest safe stage, accounting for overlapping code and dependencies. User profiles must remain the final stage unless I explicitly change that decision.

Preserve the existing design language, security architecture, project compatibility, and functionality.

---

# PART 1 — TIMELINE IMPROVEMENTS

## 1. Fix docked and detached Timeline rendering

The detached Timeline currently has major sizing and rendering issues.

Problems include:
- Panel tracks appearing compressed, faint, or missing.
- Excessive unused vertical space.
- Incorrect sizing when detaching or maximizing.
- Tracks failing to redraw properly.
- Inconsistent presentation between docked and detached modes.

Requirements:

- Make the Timeline fully responsive to resizing and maximizing.
- Ensure tracks always have readable minimum heights.
- Properly distribute available vertical space.
- Support vertical scrolling for tracks and horizontal scrolling for time.
- Keep track labels visible during horizontal scrolling.
- Add resizable track heights where appropriate.
- Support adjustable track-label column width.
- Handle different monitor sizes, resolutions, and DPI scaling.
- Ensure accurate rendering when a detached window is moved, resized, restored, or maximized.
- Preserve timeline zoom, playhead, selection, scroll positions, and collapse states when docking or undocking.
- Maintain synchronized project and playback state across windows.
- Fix the known faint-row issue.
  Also when media is double clicked on timeline it should be connected to preview meaning it should jump to where that piece of media is and highlight it

Investigate why the detached Timeline is not redrawing correctly. Check rendering lifecycle, canvas sizing, device-pixel ratio, animation frames, visibility changes, and resize observers.

Do not simply increase the size of invisible rows without addressing the underlying rendering problem.

Reuse existing Timeline components and shared-state architecture wherever practical.

## 2. Make Timeline tracks collapsible

Keep the current chronological horizontal Timeline structure.

Scenes continue to appear across the top of the timeline. Do not convert the Timeline into a vertical scene hierarchy.

Create independently collapsible groups for:

- Panels
- Music
- Text
- Backgrounds
- Overlays
- Other existing track categories where appropriate

Example:

Scenes: [Scene 1] [Scene 2] [Scene 3]

▼ Panels (4)
   Panel 1
   Panel 2
   Panel 3
   Panel 4

▶ Music (3)
▶ Text (8)
▶ Backgrounds (2)
▶ Overlays (5)

Requirements:

- Each group has a clear header and expand/collapse arrow.
- Display the number of tracks or elements in each group.
- Provide an appropriate Add (+) control where adding an element is supported.
- Collapsing a group produces a compact timing summary where useful.
- Allow groups to collapse independently.
- Add Expand All and Collapse All commands to the Rows menu.
- Remember group states appropriately.
- Ensure groups work identically in docked and detached Timeline windows.
- Preserve track positions and timing alignment.
- Maintain selection and navigation when groups are collapsed.
- Support projects containing up to 64 panels and tens of thousands of clips.

Music and Text must have the same organizational treatment as Panels.

However, do not invent additional music or text tracks where the underlying data model does not support them. Reuse existing structures and explicitly identify required model changes.

Collapsing a group is strictly a visual operation. It must never disable, mute, delete, or exclude underlying content from export.

## 3. Improve track labels and organization

Replace unclear labels that rely exclusively on P1, P2, etc. with readable labels such as:

Panel 1
Panel 2
Panel 3

Allow optional custom names where practical.

Examples:

Panel 1 — Main
Panel 2 — Left
Panel 3 — Background Detail

Display custom names consistently throughout the Timeline, Preview, panel selection controls, and Storyboard.

Preserve panel identity when layouts change between scenes.

Do not force every scene to contain the same number of panels.

## 4. Add panel-management controls

Add a visible **+ Add Panel** button where appropriate:

- Timeline Panels group
- Preview/layout editor
- Storyboard scene editor

Requirements:

- Add a panel to the selected scene or layout.
- Respect the existing 64-panel maximum.
- Immediately update Preview and track organization.
- Support panel removal and reordering.
- Support custom panel names.
- Preserve existing assignments and clip data wherever possible.
- Handle preset layouts and custom layouts correctly.
- Allow undo/redo.
- Avoid unintentionally changing unrelated scenes.
- Never delete original media when removing a panel.

Inspect existing panel operations before implementing new ones.

If the operation layer is required for safe structural edits, coordinate implementation with that stage rather than creating a competing mutation system.

## 5. Expand Timeline and Preview playback controls

Both the Timeline and Preview need accessible playback controls.

Add:

- Separate Play button
- Separate Pause button
- Stop button
- Reverse playback
- Previous frame
- Next frame
- Slow playback
- Faster playback
- Reset to normal speed

Suggested speeds:

0.25×
0.5×
0.75×
1×
1.5×
2×
4×

Requirements:

- Both toolbars control the same shared playback state.
- Changing playback in one window updates the other.
- Show the current playback direction and speed.
- Maintain correct playhead position.
- Support frame-accurate stepping.
- Reverse playback must display the correct actual frames.
- Keep text, backgrounds, panels, and other visual elements synchronized.
- Prevent overlapping audio, distortion, and desynchronization when changing speeds.
- Mute reverse audio when accurate reverse audio is unavailable.
- Reset appropriately when playback reaches a boundary.
- Avoid unnecessary re-rendering or excessive resource consumption.
- Ensure the controls remain usable in a narrow detached window.

The controls must behave consistently whether the Timeline is docked or detached.

Do not represent reverse playback as complete if only the time indicator moves backward.

## 6. Fix Select Matching dropdown positioning

The "Select matching" menu currently opens upward when it should normally open downward.

Requirements:

- Open beneath the triggering button by default.
- Open upward only when insufficient room exists below.
- Correctly anchor to the button.
- Stay within the visible window.
- Avoid unwanted overlap with other toolbar controls.
- Reposition after resizing, docking, undocking, and monitor changes.
- Support Windows DPI scaling.
- Use consistent dropdown behavior throughout the application.

Audit other Timeline menus and popovers for similar positioning problems.

## 7. Timeline visual cleanup

Improve the current Timeline without redesigning the entire application.

Focus on:

- Clear track hierarchy
- Better row contrast
- Readable labels
- Consistent spacing
- Better selected-clip highlighting
- Clean group headers
- Visible playback controls
- Intuitive scrollbars
- Resizing handles
- Compact toolbars
- Proper popup placement
- Better use of space in detached windows
- Appropriate controls for narrow layouts

Maintain the existing dark theme.

Keep advanced functions available without overwhelming beginners with dozens of permanently visible buttons.

---

# PART 2 — STORYBOARD IMPROVEMENTS

## 8. Add the hierarchical Scene View INSIDE Storyboard

**Important correction:**

The previously discussed vertical scene-by-scene organization belongs in the existing **Storyboard**, NOT as a second mode of the traditional Timeline.

Do not add a redundant Tracks/Scenes switch to the Timeline.

Instead, enhance Storyboard so it provides a genuinely different way of understanding and editing a montage.

The Timeline remains chronological and track-based.

The Storyboard becomes scene-based and organizational.

## 9. Create collapsible scene sections

Each scene should have an expandable/collapsible section.

Example:

▼ Scene 1 — Intro
   Duration: 00:12
   Layout: 2 Panels

   ▼ Panels (2)
      Panel 1 — Main
      Panel 2 — Secondary

   ▶ Text (3)
   ▶ Backgrounds (1)
   ▶ Overlays (2)

▶ Scene 2 — Main Montage
   4 Panels · 28 Clips · 00:30

▶ Scene 3 — Ending
   2 Panels · 12 Clips · 00:10

Requirements:

- Display scene name.
- Display duration and timeline position.
- Display layout type and panel count.
- Display number of clips.
- Allow expanding/collapsing entire scenes.
- Allow expanding/collapsing panel and content groups within scenes.
- Show thumbnails for scene previews where available.
- Provide useful summaries when sections are collapsed.
- Support navigation directly to a selected scene or clip.
- Clicking a scene should select it and move the playhead appropriately.
- Support scene duplication and reordering where safe.
- Provide Add Panel controls.
- Support changing scene layouts.
- Support scene-specific text, backgrounds, and overlays.
- Allow easy identification of empty panels and unassigned media.

The Storyboard should make it easy to understand and manage an entire montage without navigating through dozens of Timeline tracks.

## 10. Storyboard and Timeline integration

Both workspaces must operate on the same underlying project.

Requirements:

- Editing in Storyboard updates Timeline immediately.
- Editing in Timeline updates Storyboard immediately.
- Preserve scene and clip identity.
- Preserve undo/redo.
- Keep the current selection synchronized.
- Support jumping between Storyboard and Timeline.
- Allow navigation from a selected panel or clip to its corresponding Timeline position.
- Do not duplicate media or project structures.
- Maintain project-wide timing and music synchronization.

Global music and other project-wide audio should remain global.

Do not duplicate the same audio objects inside every scene. A scene may show relevant audio timing or a reference to the global track, but it must not become an independent copy.

Reuse existing Storyboard functionality wherever practical.

Ensure the Storyboard works with large projects without rendering every thumbnail or scene element unnecessarily.

---

# PART 3 — MEDIA TAB AND LIBRARY

## 11. Add Remove Duplicates to the Media tab

Add a visible **Remove Duplicates** button.

The feature should detect:

1. Multiple project entries referencing the same underlying file.
2. Different files containing identical media data.

Use existing Library duplicate-detection mechanisms where applicable.

Requirements:

- Show detected duplicate groups.
- Display thumbnails or filenames for comparison.
- Allow users to choose which entry to keep.
- Provide an efficient Remove Exact Duplicates action.
- Distinguish identical content from visually similar content.
- Protect media used by clips, panels, scenes, or the Library.
- Preserve or safely remap references before removing duplicates.
- Never delete physical source files automatically.
- Support scan progress and cancellation.
- Support undo where appropriate.
- Avoid duplicate hashing work when reliable existing fingerprints are available.

Removing duplicates should be safe even for large projects with many repeated clips.

Important: A media asset intentionally used multiple times in a montage is not necessarily a duplicate that should be removed from the Timeline. Duplicate asset entries and intentional clip occurrences must be treated differently.

## 12. Improve media sorting and grouping

Add appropriate **Sort By** and **Group By** controls to the Media tab and Library.

Sorting options should include:

- Name
- Date added
- Date created
- Duration
- File size
- File type
- Resolution
- Favorites
- Recently used

Grouping options should include, where meaningful:

- Panel assignment
- Scene assignment
- Unassigned media
- File type
- Collection
- Folder
- Custom group
- Favorites

Requirements:

- Allow sorting within groups.
- Allow groups to collapse and expand.
- Show group counts.
- Preserve current search and filters.
- Support media assigned to multiple panels or scenes.
- Avoid duplicating physical files when assets belong to multiple groups.
- Remember relevant preferences.
- Maintain performance with thousands of items.
- Integrate with the existing media indexing work.

### Project-specific versus Library-wide grouping

Panel and scene assignments are project-specific.

A Library asset might belong to Panel 1 in one project and Panel 4 in another.

Do not store a single global panel assignment on that asset.

Instead, provide project-context grouping or a project-usage view.

The Library must retain its own independent folder, collection, metadata, and search organization.

---

# PART 4 — MULTIPLE USER PROFILES

## 13. First audit whether multi-user support already exists

Before implementing user profiles, inspect the current codebase.

Determine whether Montage Maker already supports:

- Multiple local users/profiles
- Profile creation
- Profile switching
- Profile deletion
- Separate settings
- Separate Libraries
- Separate projects
- Profile-specific encryption
- Profile authentication
- Administrator/profile management
- Hidden profiles
- Controlled sharing between profiles

Produce a clear status report identifying:

- Fully implemented features
- Partially implemented features
- Planned but unimplemented features
- Features that need architectural changes

Do not build duplicate functionality.

If multi-user support is absent or incomplete, implement the missing capabilities during the planned User Profiles stage at the end of the roadmap.

## 14. Multiple independent user workspaces

Montage Maker should support multiple local profiles within one installation.

Each profile should have its own:

- Home screen and recent activity
- Projects and autosaves
- Library and collections
- Media metadata and indexing
- Settings and preferences
- Workspace layouts
- Browser sessions, history, cookies, and saved credentials
- Jobs and relevant job history
- Security and encryption settings
- Recovery credentials
- Optional Adult Mode preferences and related metadata providers

Profile switching must never expose one user's private data to another user.

Use proper per-profile data isolation, with explicit shared resources where permitted.

Do not merely hide other profiles' content visually while keeping their secrets accessible through the current profile.

## 15. Profile creation, switching, and management

Add a Profile Manager.

Capabilities should include:

- Create profile
- Rename profile
- Choose profile display name
- Optional avatar
- Switch profile
- Lock profile
- Change authentication settings
- Delete profile with appropriate confirmation
- Choose default profile
- Optional profile selection at startup

Switching profiles should safely handle:

- Running exports
- Downloads
- Unfinished jobs
- Open projects
- Unsaved changes
- Detached windows
- Encrypted Library access
- Browser sessions
- Background processes

Do not let a job from one profile expose information or decrypted content to another profile.

## 16. Security, private profiles, and hidden profiles

Support independently protected profiles.

Consider:

- Password or PIN authentication
- Separate encryption keys
- Profile-specific recovery
- Automatic locking
- Secure profile switching
- Hidden profiles that do not appear in ordinary profile selection
- Existing decoy access functionality
- Profile isolation across Browser, Library, Jobs, and Preview

Do not weaken existing protection to support multiple users.

A hidden profile must remain inaccessible without its proper credentials; hiding it from the UI alone is not a security feature.

Decoy credentials must never unlock or expose actual protected profile data.

Avoid persisting identifiable hidden-profile metadata in ordinary visible recents, notifications, caches, or logs.

## 17. Administrator controls and sharing

Design a sensible local profile administration model.

Potential capabilities:

- Manage profiles
- Control which profiles can access shared resources
- Share selected Library collections or projects
- Copy or import assets between profiles
- Revoke sharing
- Keep protected content private by default

Sharing should be explicit and permission-based.

Do not silently share an entire Library, saved browser credentials, encryption keys, or sensitive project metadata.

Important: Application-level administrator permissions are not a substitute for operating-system security. Document which threats are and are not covered by local profile isolation.

## 18. Preserve existing project and Library data

Adding profiles must not damage current Montage Maker installations.

Requirements:

- Migrate existing single-user data into a default profile safely.
- Preserve existing projects and Library contents.
- Preserve encryption and recovery compatibility.
- Preserve Stable and Dev data separation.
- Avoid duplicating large media collections unnecessarily.
- Provide rollback or recovery procedures for failed migrations.
- Validate migration with real test fixtures and backups.
- Ensure existing updates continue to work.

Do not introduce cloud accounts, subscriptions, or licensing as prerequisites for local profiles.

This phase is about multiple users sharing one installation securely, not Free/Pro entitlements.

---

# PART 5 — IMPLEMENTATION AND QUALITY ASSURANCE

## 19. Architecture review before coding

Inspect the existing:

- Timeline
- Storyboard
- Preview
- Playback engine
- Scene and panel data models
- Detached workspace system
- Media tab
- Library and indexing
- Duplicate detection
- Security and encryption
- Profile-related code

Identify:

1. What already exists.
2. What is broken.
3. What can be reused.
4. What requires modification.
5. What depends on another planned development stage.
6. What can be implemented without creating incompatible systems.

Do not start a large rewrite without identifying the existing architecture.

## 20. Implement in manageable stages

Recommended division:

**Stage A — Timeline rendering and layout**
- Fix detached Timeline sizing.
- Restore visibility of all tracks.
- Fix redraw behavior.
- Improve window responsiveness.

**Stage B — Timeline organization**
- Collapsible Panels, Music, Text, Backgrounds, and Overlays.
- Better labels and track hierarchy.
- Group controls and visual polish.

**Stage C — Playback and panel management**
- Separate playback controls.
- Reverse and variable-speed playback.
- Shared Timeline/Preview state.
- Add/remove/reorder panels.

**Stage D — Storyboard organization**
- Expandable scene sections.
- Scene-specific panel and content grouping.
- Improved navigation and scene management.

**Stage E — Media organization**
- Remove Duplicates.
- Sorting and grouping.
- Project-based panel and scene assignment views.

**Stage F — Multi-user profiles**
- Audit current functionality.
- Implement missing profile functionality in the existing User Profiles roadmap stage.
- Secure data isolation, switching, administration, and sharing.

The letters above are organizational labels for this request, not replacements for the existing roadmap stages.

Schedule each portion around current work and dependencies.

## 21. Required testing

Run:

- TypeScript typecheck
- Full automated test suite
- Production build
- Appropriate integration tests
- Real application visual tests

Test specifically:

**Timeline**
- Docked rendering
- Detached rendering
- Window resizing/maximizing
- Different DPI settings
- Group collapse/expand
- Scroll and zoom
- Playhead synchronization
- Reverse playback
- Variable playback speed
- Frame stepping
- Dropdown positioning

**Storyboard**
- Scene expansion/collapse
- Panel-group expansion
- Scene selection
- Scene reordering
- Cross-view synchronization

**Media**
- Duplicate detection
- Active-reference preservation
- Sorting/grouping
- Thousands-of-files performance

**Profiles**
- Profile isolation
- Authentication
- Locking and switching
- Browser-session separation
- Jobs and encrypted storage
- Migration from existing single-user installs
- Sharing and revocation


Do not claim visual behavior was verified merely because tests passed. Inspect the actual rendered interface.

## 22. Reporting and completion requirements

For each completed stage:

- List exactly what was implemented.
- Identify reused components and operations.
- Report the test suite results.
- Confirm build and typecheck status.
- State which UI behaviors were physically verified.
- Clearly identify anything not visually tested.
- Identify known remaining bugs.
- Commit completed changes with descriptive messages.
- Keep documentation and checklists accurate.

Do not mark a feature finished based only on a subagent's summary. Verify that the actual implementation exists.

If a stage cannot be safely completed, report the blocker and preserve the current working state.

**Final objective:**

Make Montage Maker feel like a polished, powerful, and intuitive media creation platform.

The Timeline should be excellent for precise editing.

The Storyboard should be excellent for scene-level organization.

The Media tab and Library should make thousands of assets easy to manage.

Multiple user profiles should eventually provide independent, secure workspaces within one installation.

Preserve what already works. Improve the existing architecture rather than rebuilding the application unnecessarily.