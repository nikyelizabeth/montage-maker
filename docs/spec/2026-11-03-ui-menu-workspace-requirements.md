# MONTAGE MAKER — PROFESSIONAL UI, MENU SYSTEM & INTELLIGENT WORKSPACE REDESIGN

## Complete Implementation Requirements

I want to redesign Montage Maker's application header, menu system, contextual toolbars, startup behavior, detachable windows, and workspace management.

Use the previously supplied DaVinci Resolve screenshot as the primary structural reference for the top of the application.

I want Montage Maker to feel like professional desktop editing software, with a compact application menu, organized contextual controls, and intelligent window management.

This is primarily a usability, organization, and workspace-management improvement—not an attempt to replace the existing editor.

### Primary objectives

1. Create a compact DaVinci Resolve–style application menu.
2. Match the Windows title bar to Montage Maker's existing dark theme.
3. Organize existing functionality into conventional File, Edit, Timeline, Clip, View, Playback, AI, Security, and other menus.
4. Introduce contextual toolbars that change depending on the active workspace.
5. Reduce clutter in the current application header.
6. Support intelligent fullscreen and window-restoration behavior.
7. Automatically position detached windows beside existing application windows.
8. Collapse undocked panels into tiny placeholders instead of leaving large empty regions.
9. Allow the remaining workspace to expand into the freed space.
10. Save window positions, dimensions, and layout preferences independently for each user profile.
11. Introduce customizable workspace presets and window arrangement options.
12. Preserve the existing security architecture, AI assistant integration, and editing functionality.

**Important development instructions:**

* Inspect the existing implementation before making changes.
* Reuse existing actions and components wherever possible.
* Do not create competing menu, window-management, or workspace-state systems.
* Do not overwrite uncommitted changes or interfere with active development agents.
* Integrate the work into the existing development queue at a safe point.
* Continue working through implementation and verification without unnecessary requests for input.
* Make reasonable implementation decisions independently when requirements are sufficiently clear.
* Report genuine blockers rather than claiming unsupported features are complete.
* Preserve existing Stable/Dev data separation and user-profile security boundaries.

---

# PART 1 — PROFESSIONAL APPLICATION HEADER

## 1. Match the DaVinci Resolve reference

The current Montage Maker interface has a large application header with several controls spread across the top.

I want something more compact and conventional.

Use the supplied DaVinci Resolve screenshot as a structural reference.

The intended arrangement is:

**Row 1 — Application title and traditional menus**

Montage Maker | File | Edit | Trim | Timeline | Clip | View | Playback | Media | AI | Tools | Security | Window | Help

**Row 2 — Workspace navigation and contextual tools**

Montage | Library | Convert | Split/Trim | Jobs | Browser

Alongside or beneath these, depending on available space, provide relevant quick-access editing tools.

**Optional compact controls**

Undo / Redo | Project Name | Save Status | Quick/Advanced | Export | Profile | Lock

These should fit naturally into the header without excessive vertical height.

### Design principles

* Compact professional appearance.
* Small, readable menu labels.
* Consistent spacing.
* Consistent iconography.
* Minimal wasted vertical space.
* Dark styling matching the rest of Montage Maker.
* Familiar desktop application behavior.
* No unnecessary decorative header sections.
* No oversized ribbon interface.
* No duplicate controls performing the same function in adjacent rows.

The goal is to resemble the organization and efficiency of professional video editors, not to copy DaVinci Resolve's exact visual assets.

Preserve Montage Maker's own visual identity.

---

# PART 2 — TITLE BAR AND WINDOW CHROME

## 2. Dark title-bar integration

The current Windows title bar can appear light while the application uses a dark interface.

Make the entire top section visually consistent.

Investigate the most appropriate Electron-supported implementation, including native theme integration and title-bar overlays.

Requirements:

* Match the existing dark UI theme.
* Use existing theme variables.
* Preserve minimize, maximize, restore, and close controls.
* Preserve window dragging.
* Support double-click maximization.
* Ensure interactive menu areas are not treated as draggable regions.
* Support fullscreen correctly.
* Maintain appropriate focus indicators.
* Support multiple monitors and Windows display scaling.
* Apply a consistent treatment to detached application windows.
* Preserve platform-specific window conventions.

On Windows, I want the integrated dark appearance.

On macOS, respect native traffic-light buttons and system menu conventions.

On Linux, support compatible window managers without assuming every environment provides identical title-bar capabilities.

Use supported APIs rather than fragile operating-system workarounds.

### Development indicator

Development builds should display a subtle DEV indicator.

Stable builds should display the normal Montage Maker name.

Do not make the development label part of the permanent product branding.

---

# PART 3 — TRADITIONAL APPLICATION MENU SYSTEM

## 3. Top-level menu organization

Implement the following primary menus:

**File | Edit | Trim | Timeline | Clip | View | Playback | Media | AI | Tools | Security | Window | Help**

The menu categories should be accessible from the top of the application.

Use separators and nested submenus for organization.

Reuse existing commands and their current security checks.

Do not create nonfunctional menu entries merely to fill out the structure.

Features not yet implemented should either be omitted, explicitly identified as coming later, or linked to an existing supported workflow.

## 4. File menu

Include appropriate commands such as:

* New Project
* Open Project
* Open Recent
* Save
* Save As
* Import Files
* Import Folder
* Export
* Project Properties
* Close Project
* Exit

Keep existing project protection and autosave behavior.

Use standard keyboard shortcuts where possible.

## 5. Edit menu

Include:

* Undo
* Redo
* Cut
* Copy
* Paste
* Duplicate
* Delete
* Select All
* Select Matching
* Preferences

Commands should apply to the currently selected editor context.

For example, deleting a selected clip should not accidentally delete the underlying media asset from disk.

Do not implement editing commands through separate logic when suitable operations already exist in the application.

## 6. Trim menu

Include applicable existing operations such as:

* Split at Playhead
* Trim Start
* Trim End
* Set In Point
* Set Out Point
* Clear In/Out
* Trim to Selection
* Ripple operations where supported
* Other relevant trim commands

Do not expose destructive or unsupported timeline operations without appropriate safeguards.

## 7. Timeline menu

Include:

* Add Scene
* Add Panel
* Timeline Settings
* Timeline Zoom
* Snapping
* Track Visibility
* Expand All Groups
* Collapse All Groups
* Scene Navigation
* Panel Navigation
* Storyboard
* Dock/Undock Timeline

Maintain the existing chronological Timeline architecture.

The Storyboard remains the separate scene-oriented organizational workspace.

Do not replace the Timeline with a vertical scene hierarchy.

## 8. Clip menu

Include applicable commands such as:

* Clip Properties
* Replace Media
* Adjust Duration
* Playback Speed
* Split
* Duplicate
* Transitions
* Filters
* Video Effects
* AI Enhance
* Audio Controls
* Remove from Timeline

Actions should be enabled or disabled according to the selected clip and its capabilities.

## 9. View menu

Include:

* Quick Mode
* Advanced Mode
* Show/Hide Library
* Show/Hide Preview
* Show/Hide Timeline
* Show/Hide Storyboard
* Show/Hide Inspector
* Show/Hide Mixer
* Focus Preview
* Fullscreen
* Expand All Sections
* Collapse All Sections
* Workspace Presets
* Restore Workspace Layout

Reuse existing panel-visibility and layout systems.

Checked menu states should accurately reflect the current UI.

## 10. Playback menu

Include:

* Play
* Pause
* Stop
* Reverse Playback
* Previous Frame
* Next Frame
* Playback Speed
* Normal Speed
* Loop Playback
* Preview Quality

These should use the same playback engine and shared state as the Timeline and Preview controls.

Do not create an independent playback implementation for the menu.

## 11. Media menu

Include:

* Import Files
* Import Folder
* Open Library
* Media Search
* Smart AI Search
* Sort Media
* Group Media
* Remove Duplicates
* Relink Missing Files
* Collections
* Media Information
* Media Analysis

Preserve the distinction between global Library organization and project-specific panel/scene assignments.

## 12. AI menu

AI is now a major part of Montage Maker and should have its own top-level menu.

Include:

* Open AI Assistant
* Ask
* Suggest
* Edit
* Smart AI Search
* AI Enhance
* AI Upscaling
* Model Manager
* Local AI Settings
* Cloud API Providers
* AI Privacy Settings
* AI Permissions
* AI Job Status

The AI assistant already supports Ask, Suggest, and Edit.

Connect menu commands to their actual implemented functionality.

AI editing operations must continue using the existing controlled operation layer and approval requirements.

AI enhancement items should become active when those features are implemented.

Do not silently send private media to cloud providers.

## 13. Tools menu

Include:

* Convert
* Split/Trim Tools
* Audio Mixer
* Batch Processing
* Performance Settings
* Storage and Cache
* Background Jobs
* Processing Queue
* Available Media Utilities

Group tools logically without creating excessively long dropdowns.

## 14. Security menu

Security should be a permanent, visible top-level category.

Include:

* Lock Application
* Switch User
* Manage User Profiles
* Profile Security
* Project Password
* Project Encryption
* Protected Library
* Automatic Lock
* Authentication Settings
* Recovery Settings
* Privacy Settings
* Security Activity Log
* Advanced Security Settings

Requirements:

* Maintain all existing authentication checks.
* Respect profile permissions.
* Protect hidden profiles.
* Preserve decoy behavior.
* Do not expose protected paths or project names.
* Prevent menu actions from bypassing application locks.
* Require reauthentication for sensitive operations where existing policies require it.

The Lock button should also remain available as a small quick-access control.

## 15. Window menu

Include:

* Dock Current Panel
* Undock Current Panel
* Dock All Windows
* Arrange Detached Windows
* Reset Window Positions
* Restore Previous Layout
* Save Workspace Layout
* Manage Workspace Presets
* Restore Default Workspace
* Window Startup Preferences
* Detached Window Preferences
* Bring Windows to Front
* Close Pop-Out Windows

Only expose controls relevant to the current window and workspace.

## 16. Help menu

Include:

* Tutorial
* Getting Started
* Keyboard Shortcuts
* Feature Guide
* Documentation
* Troubleshooting
* Report a Problem
* Check for Updates
* About Montage Maker

Reuse existing tutorial, Help, and update functionality.

---

# PART 4 — CONTEXTUAL TOOLBARS

## 17. Workspace-aware tools

Below the application menu, provide compact contextual tools similar to the reference screenshot.

The toolbar should change according to the active workspace.

### Montage workspace

Suggested tools:

* Media
* Storyboard
* Transitions
* Text
* Effects
* Audio
* AI Enhance
* Timeline
* Export

These should open or focus the corresponding existing tools.

### Library workspace

Suggested tools:

* Import
* Folders
* Collections
* Search
* Smart Search
* Duplicates
* Sort
* Group
* Enhance

### Convert workspace

Show relevant conversion and enhancement controls.

### Split/Trim workspace

Show appropriate cutting, trimming, and output controls.

### Jobs workspace

Show relevant queue and job-management controls.

### Browser workspace

Show appropriate browser and extraction controls.

Do not display irrelevant editing controls in every workspace.

## 18. Customizable toolbar

Allow users to configure which optional tools appear in the contextual toolbar.

For example:

* Show/Hide AI Enhance
* Show/Hide Text
* Show/Hide Transitions
* Show/Hide Effects
* Show/Hide Audio
* Show/Hide Storyboard

Preserve essential navigation and safety controls.

Allow a Reset Toolbar command.

Save preferences per user profile.

Maintain sensible defaults for Quick and Advanced modes.

## 19. Compact quick-access controls

Keep frequently used operations visible.

Examples:

* Save
* Undo/Redo
* Current Project
* Save Status
* Export
* Lock
* Current Profile

Keep buttons compact and visually consistent.

Use informative tooltips.

Avoid duplicating items already prominently available nearby.

Use responsive overflow controls on narrow windows.

---

# PART 5 — PROFESSIONAL MENU BEHAVIOR

## 20. Standard desktop interactions

Implement:

* Click-to-open menus.
* Keyboard navigation.
* Arrow-key selection.
* Enter to activate.
* Escape to close.
* Appropriate Alt-based menu access on Windows.
* Nested submenus.
* Checked states for toggles.
* Disabled states.
* Keyboard shortcut labels.
* Consistent hover behavior.
* Proper focus handling.
* Screen-reader support.
* Automatic menu positioning.
* Window-boundary detection.

Menus should open below their controls by default and reposition only when necessary.

Fix inconsistent upward-opening behavior where space below is available.

Ensure menus remain usable when windows are resized or moved between displays.

## 21. Shared command architecture

Inspect the existing command and operation systems.

Where practical, create or extend a centralized command registry that can be used by:

* Application menus
* Toolbars
* Context menus
* Keyboard shortcuts
* Command Search
* AI editing operations

Commands should identify:

* Command ID
* Label
* Description
* Category
* Shortcut
* Availability
* Required context
* Permission requirements
* Action handler

Avoid duplicated implementations.

Security must remain enforced by authoritative backend checks, not just by renderer menu visibility.

## 22. Command Search

Add a searchable command palette.

Suggested shortcut:

**Ctrl+Shift+P** on Windows/Linux, with an appropriate macOS equivalent.

Users should be able to search for commands such as:

* Export Project
* Remove Duplicates
* Open Mixer
* AI Upscale
* Lock Application
* Manage Profiles
* Reset Workspace
* Dock Timeline

Show command shortcuts where available.

Respect permissions and command availability.

---

# PART 6 — STARTUP WINDOW BEHAVIOR

## 23. First-run fullscreen

On the first launch of a new installation or newly created user profile, open Montage Maker in fullscreen mode.

This should be the initial default experience.

Provide a clear way to exit fullscreen.

Do not repeatedly treat an existing profile as a new profile.

Maintain an explicit first-launch-completed state per profile.

## 24. Restore last-used window state by default

After the initial launch, the default behavior should be to restore the last window state used by that profile.

Examples:

* Previously fullscreen → reopen fullscreen.
* Previously maximized → reopen maximized.
* Previously windowed → restore prior dimensions.
* Previously on a second monitor → restore there if available.

Distinguish fullscreen from maximized.

Save appropriate normal window bounds separately so that exiting maximized/fullscreen restores a usable window size.

## 25. Startup preferences

Add:

**Preferences → Window & Workspace → Startup**

Options:

* Restore Last Window State — default for subsequent launches
* Always Open Fullscreen
* Always Open Maximized
* Always Open Windowed

Allow the user to override the initial first-run fullscreen preference during setup if that preference is already configurable.

The explicit Always options should override last-state restoration.

Store preferences independently for each profile.

## 26. Window state persistence

Save:

* Window position
* Width
* Height
* Maximized state
* Fullscreen state
* Last display
* Workspace mode
* Panel visibility
* Relevant layout state

Restore safely.

If a monitor is disconnected, reposition the window onto an available display.

Account for:

* Windows taskbar
* macOS Dock/menu bar
* Linux desktop work areas where available
* Resolution changes
* DPI changes
* Multiple-monitor configurations
* Minimum window dimensions

Never restore windows entirely off-screen.

---

# PART 7 — INTELLIGENT DETACHED WINDOW PLACEMENT

## 27. Automatic placement enabled by default

When a user undocks a panel, the new window should normally appear beside the existing application window.

It should not simply open directly over the main interface.

Add:

**Preferences → Window & Workspace → Detached Windows**

Setting:

**☑ Automatically arrange newly detached windows**

Enabled by default.

The preference must be profile-specific.

## 28. Placement algorithm

When undocking a panel:

1. Identify the originating window.
2. Determine its current monitor.
3. Inspect available display work areas.
4. Inspect existing Montage Maker window positions.
5. Determine suitable positions.
6. Select a location that minimizes overlap while maintaining usable window dimensions.
7. Open the detached panel in that position.

Preferred positions:

* Right
* Left
* Below
* Above

Choose the best available location rather than always using a fixed direction.

## 29. Panel-specific placement preferences

Use reasonable placement preferences according to panel type.

### Timeline

Prefer a wide area.

Below the editor may be appropriate when vertical space exists.

A second monitor may be preferable if the main editor is maximized.

### Library

Prefer left or right.

### Inspector / Properties

Prefer right or left.

### Preview

Prefer an area with sufficient width and height.

### Mixer

Prefer a location adjacent to the editing workspace.

### Other tabs and panels

Choose whichever available side provides the best usable dimensions.

These are preferences, not rigid rules.

## 30. Avoid overlapping windows unnecessarily

Evaluate:

* Parent window bounds
* Other detached windows
* Available monitor work areas
* Requested window size
* Minimum window size
* Available free space
* Display scaling
* Taskbars and docks

Prioritize:

1. Full visibility.
2. Usable dimensions.
3. Minimal overlap.
4. Proximity to the originating window.
5. Appropriate panel shape.
6. Respect for previously saved user positions.

Do not shrink windows below reasonable minimum dimensions simply to eliminate overlap.

If the parent window occupies an entire monitor, prefer usable space on another monitor when available.

If no suitable non-overlapping position exists, choose a reasonable visible position with the least disruptive overlap.

Do not automatically resize or reposition the main editor without explicit user permission.

## 31. Multi-monitor behavior

Support setups with one, two, or more monitors.

When a secondary monitor has sufficient space, it may be the best location for a newly detached window.

Remember manually selected window positions.

If the user moves the Timeline to a secondary monitor, future restoration should respect that choice when the display remains available.

If the monitor disappears, recover the window safely.

## 32. Manual placement override

When automatic placement is disabled:

* Use saved positions where available.
* Otherwise use standard window placement.
* Do not forcibly reposition new detached windows according to the automatic arrangement algorithm.

Users must always be able to move and resize detached windows manually.

Once the user deliberately moves a window, do not repeatedly snap it back.

## 33. Arrange Windows command

Add:

**Window → Arrange Detached Windows**

This should rearrange currently detached windows into suitable positions when explicitly requested.

Also add:

**Window → Reset Detached Window Positions**

Provide sensible recovery behavior for off-screen or inconveniently arranged windows.

---

# PART 8 — COMPACT REDOCKING PLACEHOLDERS

## 34. Eliminate large empty regions after undocking

This is a critical requirement.

Currently, undocking certain panels—particularly the Timeline—can leave a large empty area in the main editor containing a prominent Dock/Redock button.

This defeats the purpose of undocking.

**When a panel is detached, its original area must collapse and release the space to surrounding panels.**

Do not merely hide the content while preserving the original grid dimensions.

## 35. Timeline behavior

Before undocking:

[Preview]

[Timeline]

After undocking:

[Expanded Preview]

[↳ Timeline undocked · Dock]

The Timeline placeholder should be a tiny strip or header-level control.

It should not retain the Timeline's original height.

The Preview should be able to expand into the freed area.

Keep the indicator near the Timeline's original location, typically beneath the relevant workspace content.

## 36. Library behavior

When the Library is detached:

* Collapse the original Library area.
* Display a compact docking indicator near the left-side region.
* Allow the Preview and adjacent panels to expand horizontally.
* Preserve Library state in the detached window.

Do not leave a blank sidebar of the original width.

## 37. Inspector / Properties behavior

When detached:

* Collapse the original right-side region.
* Display a small docking indicator near its former position.
* Allow adjacent content to occupy the freed width.

## 38. Preview behavior

When detached:

* Collapse the original Preview region.
* Display a small return indicator.
* Allow the Timeline and other nearby content to expand appropriately.

Preserve playback and selection synchronization.

## 39. Mixer and other panels

Apply the same behavior to:

* Mixer
* Timeline
* Library
* Preview
* Inspector
* Other detachable panels or supported tab content

For detachable tabs, position the compact indicator at the original tab or an appropriate nearby navigation location.

Do not leave an oversized placeholder occupying the old content region.

## 40. Compact placeholder design

Use a minimal design such as:

[↳ Timeline · Dock]

or:

[Timeline detached ↗]

The indicator should:

* Be recognizable.
* Use minimal space.
* Match the existing theme.
* Support keyboard access.
* Have a useful tooltip.
* Offer an easy way to focus the detached window.
* Offer a Dock action.
* Remain associated with the original panel location.

Avoid oversized buttons, excessive padding, or large empty containers.

## 41. Actual layout reflow

The remaining UI must genuinely reclaim the freed space.

Update the layout sizing logic rather than merely hiding children.

Ensure that:

* Flex/grid tracks shrink correctly.
* Minimum-height constraints do not preserve empty regions.
* Adjacent panels expand.
* Splitters remain functional.
* Multiple panels can be detached simultaneously.
* Docking restores an appropriate layout.
* No content becomes inaccessible.

For example, if the Timeline is undocked to a second monitor, the main Preview should be able to occupy nearly the full central editing region.

This is a central goal of the redesign.

---

# PART 9 — REDOCKING AND WINDOW RESTORATION

## 42. Restore panels correctly

When redocking a panel:

* Return it to its original region.
* Restore appropriate dimensions.
* Restore internal scroll positions.
* Restore selection.
* Restore Timeline zoom where applicable.
* Preserve the playhead.
* Preserve panel configuration.
* Preserve editing context.
* Maintain playback synchronization.

Do not reset panel contents simply because a window was docked or undocked.

## 43. Repeated docking and undocking

Test repeated cycles.

Undock → resize → move → dock → undock again.

Ensure:

* No duplicated panel instances.
* No lost state.
* No disappearing controls.
* No broken layout constraints.
* No leaked event listeners.
* No inconsistent saved positions.

Use the existing workspace/window registration system.

## 44. Saved detached window positions

Remember each detached window's last manually chosen position and size.

When reopening a saved workspace:

* Prefer the user's saved position if valid.
* Use automatic placement for new or invalid positions.
* Recover windows from unavailable monitors.
* Preserve appropriate panel dimensions.

Do not override valid saved positions just because automatic placement is enabled.

---

# PART 10 — SAVED WORKSPACE LAYOUTS

## 45. Add workspace presets

Allow users to save and restore named workspace configurations.

Suggested presets:

**Editing**

* Library left
* Preview center
* Timeline bottom
* Inspector right

**Dual Monitor**

* Main editor on primary display
* Timeline on secondary display
* Preview expanded

**Media Organization**

* Expanded Library
* Compact Preview
* Media organization tools emphasized

**AI Editing**

* Preview central
* AI Assistant visible
* Relevant AI tools accessible

**Audio Mixing**

* Mixer and Timeline emphasized

These are suggested defaults, not rigid layouts.

## 46. User-created workspace presets

Add:

**Window → Save Workspace Layout**

Allow:

* Name workspace
* Save current panel positions
* Save docked/undocked state
* Save window sizes
* Save visibility preferences
* Restore a saved workspace
* Rename a workspace
* Delete a custom workspace

Include a Restore Default Workspace command.

Store configurations per user profile.

Handle missing monitors gracefully when restoring presets.

---

# PART 11 — MULTIPLE USER PROFILE INTEGRATION

## 47. Profile-specific workspace preferences

Montage Maker now supports multiple user profiles.

Each profile should have independent:

* Startup preferences
* Last window state
* Window dimensions
* Main window position
* Detached window positions
* Automatic placement preference
* Workspace presets
* Toolbar preferences
* Quick/Advanced mode
* Panel visibility
* Relevant UI layout settings

Do not allow one profile's preferences to overwrite another's.

## 48. Profile switching

When changing profiles:

* Save the departing profile's workspace state.
* Securely close or transition profile-owned windows.
* Respect active job policies.
* Prevent private media from remaining visible.
* Prevent protected previews from appearing in another profile.
* Restore the incoming profile's saved workspace.
* Preserve existing locking and authentication behavior.

This applies to:

* Ordinary profiles
* Administrator profiles
* Hidden profiles
* Decoy sessions

No cross-profile information should leak through window titles, recent menus, thumbnails, command search, or detached windows.

## 49. Security-sensitive UI

All security menu commands must use existing authorization logic.

Do not rely on visual hiding alone.

Maintain appropriate restrictions on:

* Profile management
* Encryption settings
* Recovery settings
* Protected Library access
* Project passwords
* Hidden profiles
* Security logs

When the application is locked, sensitive menus and workspace contents must respect that state.

---

# PART 12 — PLATFORM COMPATIBILITY

## 50. Windows, macOS, and Linux

Design the architecture to support all three desktop operating systems.

### Windows

Use a compact dark integrated title/menu presentation.

Support native window controls and Windows display scaling.

### macOS

Follow macOS conventions for:

* Native application menu
* Window controls
* Preferences
* About
* Quit
* Fullscreen

Share the command architecture with Windows without forcing Windows-specific visual behavior.

### Linux

Support appropriate desktop conventions and window-management behavior.

Do not assume every window manager allows identical positioning or title-bar customization.

Use capability detection and graceful fallbacks.

Do not claim full cross-platform validation without testing on the relevant platforms.

---

# PART 13 — IMPLEMENTATION ARCHITECTURE

## 51. Inspect existing code first

Review:

* `src/renderer/src/components/TopBar.tsx`
* `src/renderer/src/components/Menu.tsx`
* `src/renderer/src/App.tsx`
* Existing CSS/theme definitions
* `src/main/index.ts`
* `src/main/workspaceWindows.ts`
* Window creation and registration
* Workspace state persistence
* Layout components
* User-profile storage
* Security/lock integration
* Existing keyboard shortcuts

Find existing functionality that can be reused.

## 52. Reuse the current window manager

Do not introduce a second independent workspace-window manager.

Extend existing structures for:

* Window positions
* Saved state
* Detachment
* Redocking
* Display detection
* Window ownership
* Security
* Profile isolation

Keep window-placement calculations separate from Electron-specific side effects where practical so they can be unit-tested.

## 53. Maintain application performance

The redesign must not introduce unnecessary:

* Renderer processes
* Background polling
* Excessive resize observers
* Frequent layout recalculations
* React render loops
* Event listener leaks
* Duplicate state synchronization
* Window recreation
* Expensive layout measurement

Use existing state and communication mechanisms wherever possible.

Handle high-DPI monitors and large workspaces efficiently.

---

# PART 14 — TESTING AND QUALITY ASSURANCE

## 54. Application menu testing

Verify:

* Every menu opens.
* Commands invoke the correct actions.
* Keyboard navigation works.
* Shortcut labels are correct.
* Unavailable commands are disabled.
* Menus remain within screen bounds.
* Submenus work.
* Quick and Advanced modes behave correctly.
* Security restrictions remain enforced.
* Contextual toolbars change appropriately.
* Narrow windows remain usable.

## 55. Title-bar testing

Verify:

* Dark theme matching.
* Minimize.
* Maximize.
* Restore.
* Close.
* Window dragging.
* Double-click maximize.
* Fullscreen.
* DPI scaling.
* Multiple monitors.
* Detached window appearance.

## 56. Startup testing

Test:

* First installation.
* New profile.
* Existing profile.
* Last-used fullscreen.
* Last-used maximized.
* Last-used windowed.
* Always Fullscreen.
* Always Maximized.
* Always Windowed.
* Restore Last State.
* Missing monitor.
* Changed resolution.
* Different DPI settings.

## 57. Detached window testing

Test:

* Timeline
* Library
* Preview
* Inspector
* Mixer
* Other supported detachable panels

Test with:

* One monitor
* Two monitors
* Multiple monitors
* Automatic placement enabled
* Automatic placement disabled
* Previously saved positions
* Manual window movement
* Repeated docking/undocking
* Multiple detached windows
* Main window maximized
* Main window fullscreen
* Limited available screen space

Confirm windows do not unnecessarily cover the parent window when suitable space is available.

## 58. Placeholder and layout testing

For each detachable panel, verify:

1. The original content disappears.
2. Its placeholder becomes genuinely compact.
3. The original space is released.
4. Adjacent panels expand.
5. The Dock control remains accessible.
6. Docking restores the panel.
7. The panel's internal state is preserved.
8. Repeating the process does not damage the workspace.

Do not mark this feature complete if the large empty region still exists.

## 59. Workspace preset testing

Verify:

* Save Workspace
* Restore Workspace
* Rename
* Delete
* Default Reset
* Multi-monitor layouts
* Missing monitor recovery
* Profile-specific storage
* Docking state restoration

## 60. Security and regression testing

Verify:

* Profile switching.
* Locked sessions.
* Hidden profiles.
* Decoy sessions.
* Protected Library content.
* Active jobs.
* Encrypted projects.
* Detached windows during locking.
* No sensitive information in recent menus or window titles.

Run:

* TypeScript typecheck.
* Relevant unit tests.
* Full regression suite.
* Production build.
* Actual application visual verification.

Tests alone are not sufficient for this UI work.

Visually inspect the rendered interface and compare its compactness and usability with the supplied reference.

---

# PART 15 — IMPLEMENTATION ORDER

Implement this work in manageable stages.

### Stage 1 — Architecture audit

Identify existing menus, commands, workspace state, and window-manager functionality.

Document what is reusable.

### Stage 2 — Professional title bar and application menu

Implement the compact dark top interface.

Create the traditional menu system.

Preserve existing commands.

### Stage 3 — Contextual toolbars

Organize workspace controls.

Remove redundant toolbar clutter.

Add responsive behavior.

### Stage 4 — Command Search and menu polish

Improve shortcuts, command discovery, submenus, and accessibility.

### Stage 5 — Startup and window state

Implement first-run fullscreen and last-state restoration.

Add per-profile startup preferences.

### Stage 6 — Intelligent detached window placement

Implement automatic placement and manual overrides.

Support multiple displays.

### Stage 7 — Compact redocking placeholders

Collapse original panel regions and reclaim workspace space.

Ensure layout reflow.

### Stage 8 — Workspace presets

Allow saving and restoring custom layouts.

### Stage 9 — Security and profile integration

Verify all features remain isolated and secure across profiles.

### Stage 10 — Full verification

Perform actual visual testing, regression testing, performance checks, and build validation.

These stages are subdivisions of this request, not replacements for the existing development roadmap.

Coordinate them with ongoing work.

---

# FINAL ACCEPTANCE CRITERIA

Do not consider this redesign complete until the following conditions are met:

1. Montage Maker has a compact professional menu system resembling the structure of the supplied DaVinci Resolve reference.

2. The Windows title bar matches the dark application interface.

3. Existing commands have been organized without losing functionality.

4. Contextual toolbars show relevant tools without excessive clutter.

5. Security and AI have appropriate top-level menus.

6. New profiles open fullscreen on first use by default.

7. Existing profiles restore their last-used window state unless an explicit override is selected.

8. Automatically placed detached windows appear beside existing application windows whenever suitable space exists.

9. Users can disable automatic window placement.

10. Manual window positions are respected and remembered.

11. Detaching the Timeline collapses its original area into a tiny Dock indicator.

12. The Preview expands into the space freed by the detached Timeline.

13. The same compact-placeholder behavior works for other detachable panels.

14. Redocking restores the panel and its relevant internal state.

15. Window and layout preferences are independent for each user profile.

16. Users can save and restore workspace presets.

17. The application remains usable on different monitor configurations and display scales.

18. All existing security restrictions remain enforced.

19. Automated tests and production builds pass.

20. The actual application has been visually verified.

## OVERALL OBJECTIVE

I want Montage Maker to feel like a polished professional media editing application rather than an accumulation of separate tools.

The top interface should be compact, familiar, and organized.

The workspace should intelligently adapt when panels are detached or redocked.

The application should remember how each user prefers to work.

Most importantly, **undocking a panel must create more usable space in the main application, not leave behind a large empty placeholder.**

Preserve Montage Maker's existing capabilities and architecture while making the entire interface more efficient, intuitive, and professional.
