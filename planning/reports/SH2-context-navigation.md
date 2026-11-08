Task: SH2-context-navigation · Result: partial

## Changes
- `src/shared/navModel.ts` (new): nav registry. Always-reachable places (Library, Convert, Jobs, Browser) + the active studio's destinations + pinned ones; other studios' destinations in `overflow`. DAW destinations (arrange, pianoRoll, musicMixer) registered but never returned while `musicStudio` is off. In Video the bar is exactly today's six tabs in today's order.
- `src/shared/commands.ts`: `studio.video/music/combined` (Ctrl+Alt+1/2/3, global keys); `CommandDef.scope` (`global|video|music`); `CommandContext.studio`; video-only commands (`workspace:montage` need) hidden in Music Studio; `validateCommands` understands scopes (same key may repeat across video/music, never against a global key or inside one scope).
- `src/shared/shortcuts.ts`: dispatcher gets scopes: `commandForKey(..., {studio, focus})`, `scopeActive`. Scoped keys never fire while typing; in Combined the focused side decides.
- `src/shared/workspacePreset.ts`: built-in "Video Studio" (current default layout) plus registered-but-hidden "Music Studio" and "Combined Production" (`requires: 'musicStudio'`). `builtinPresets/findPreset` take flags. User presets unchanged.
- `src/shared/workspaceMode.ts` + `types.ts` (`UiPrefs.studios`) + new `src/shared/layoutPrefs.ts` (normalizers moved out of `main/settings.ts` so tests can import them): `switchStudioLayouts` saves the leaving studio's layout (Quick/Advanced + panel sizes/sections) and restores the entered studio's, per profile.
- `src/shared/headerLayout.ts`: switcher on row 1 with a give-way order (see Deviations).
- `Header.tsx`, `StudioNotice.tsx` (new), `App.tsx`, `useShortcuts.ts`, `menuModel.ts`, `menuItems.ts`, `styles.css`: Video | Music | Combined segmented control (dropdown when tight), View-menu radio group, Command Search entries (via the registry), honest notice for Music/Combined ("arrives in 1.6.5", no controls), Export / Quick-Advanced / estimate hidden while Music's notice shows, stronger active-tab marker (fill + 3 px bar), `workspaceView` drives the notice/empty states.
- `docs/spec/2026-11-03-ui-command-map.md`: studio commands listed.
- Tests: new `test/studioNav.test.ts` (13: nav, scopes/dispatcher, collisions, command state, header fit, layout round trip and normalisation); `test/workspacePreset.test.ts` updated (8 built-ins, 6 offered, hidden DAW presets).
- In-app check script (gitignored): `planning/app/checks/sh2-nav.mjs`.

## Commits
- a3afe12 UI 1.6.2: SH2-context-navigation Studio switcher, context nav, per-studio layouts, shortcut scopes

## Checks
- `npm run typecheck`: clean.
- Focused tests (commands, menuItems, headerLayout, shortcuts, workspacePreset, toolbarModel, workspaceMode, startup, commandSearch, nativeMenu, studioNav): all pass.
- Full `npm test`: 1571 tests, 1570 pass, 0 fail, 1 skipped. `npm run build`: ok.

## Agent findings
None consulted.

## Deviations / open questions
- **Partial.** Not done, each needs more than this task could do safely: (a) user-pinned destinations have the model (`navFor({pinned})`, `parsePinned`, tested) but no UI to pin and no stored pref yet; (b) per-workspace saving covers panels, sizes, sections and Quick/Advanced; detached windows, monitors and Inspector state are not per-studio yet (main-process window state); (c) contextual help and the New flows do not read the studio yet; (d) "Player" and "Documents" are not destinations in this app yet, so not in the nav registry.
- Header trade-off at 1280 in Video (13 menus): the full menu bar outranks the switcher, so the switcher shows as one "Video ▾" dropdown and the project name is hidden (name gives way first, as before). At 1920 it is the segmented control with the name shown. In Music/Combined (fewer menus) the segmented control fits at 1280. The window cannot be resized below ~1100 px, so the 760 px case was not reachable in-app; `headerLayout` is unit-tested there.
- Music/Combined while the flag is off are session-only (not saved, no layout swap), so the app never starts in a notice.
- In Music the Montage tab stays visible only while its view is the one showing (the notice sits in it).

## In-app checks
All via `planning/app/checks/sh2-nav.mjs` (final run: 0 failed). Screenshots: `planning/app/shots/162-SH2-video-1280.png`, `162-SH2-video-1920.png`, `162-SH2-music-1280.png`, `162-SH2-combined-1280.png`, `162-SH2-viewmenu-1280.png`, `162-SH2-narrow-760.png`.
- Header ≤ 56 px, no clipping, full menu bar kept, switcher visible at 1280 and 1920: pass
- Video tabs unchanged (Montage, Library, Convert, Split, Jobs, Browser) at both sizes: pass
- Music shows the "arrives in 1.6.5" notice with no buttons; no Export / Quick-Advanced in it: pass
- Library reachable from Music; Combined shows the same notice: pass
- Ctrl+Alt+1 back to Video with the montage shown; Ctrl+Alt+2 to Music: pass
- View menu lists the three studios as radio items; Command Search opens: pass
- Not run: DPR 1.5, detached-window layouts, a project with a music section (no DAW yet).

## Manual checks needed
- Look at the header at 1280 in Video: is the "Video ▾" dropdown plus hidden project name acceptable, or do you prefer the segmented control with a hamburger menu?
- Switch Video ↔ Music ↔ Combined a few times with Advanced mode panels resized: confirm Video comes back as you left it (the saving only happens for studios that exist, so with the flag off only the Video layout is stored).
