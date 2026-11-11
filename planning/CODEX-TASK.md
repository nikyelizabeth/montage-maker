## STATE (updated 2026-11-10T20:45 by claude-opus)
Last commit: (this commit) FIX-seamless-picker-to-keypad-handoff: picker hands its window place to the profile process, keypad window shown in place before the picker hides
Done: 1 (measured after; before read from code), 2, 3, 4, 5
Next action: none — UI review queued as planning/queue/3495a21-UIREVIEW-FIX-seamless-picker-to-keypad-handoff.md
Failing: none (full suite 3592/3587 pass/0 fail/5 skip)
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Agents: claude-opus
Id: FIX-seamless-picker-to-keypad-handoff
Release: next private build (owner bug report 2026-11-10 19:20, dev-5)
Requested: 2026-11-10 19:24
Lane: A
Overlap-ok: yes
Size: medium
Depends: none
Owns: src/main/pickerRole.ts, src/main (profile-process window creation/show ordering + splash hand-off only), src/main/ipcGuard.ts (window helpers only), LockScreen.tsx + login CSS (pad entrance animation only), planning/app/checks/ (harness checks), tests, planning/reports
Must-not-touch: process-per-profile isolation (keep the picker and each profile in separate processes), unlock/PIN/key logic, encryption, profile storage, hidden-profile rules

# Goal (owner's words + answer)
"I'm still getting two login screens." Owner clarified: after clicking Nicole, the second screen is **the keypad, but in a new window** â€” the picker window visibly closes and a new window opens/jumps, instead of the keypad simply appearing on the same screen (the owner's design: "keypad hidden until you click on a profile").

## Required result
From the user's point of view there is ONE login screen: splash â†’ tiles â†’ click Nicole â†’ the tiles move away and the keypad appears **in place**, same window position, size, maximized/fullscreen state, background and brand, with no close/reopen, no flash, no jump, no taskbar flicker.

## Checkpoints
1. Measure first (harness, background windows): record window bounds/state, taskbar entries and frames around the click (before, +100 ms, +300 ms, +600 ms, +1 s) and show the flash/jump. Report it.
2. Hand-off design (keep separate processes): the profile process creates its window **hidden**, with exactly the picker window's bounds and maximize/fullscreen state (passed from the picker), same background colour + login background, and renders straight into the pad stage. The picker window stays visible (tiles fade, a matching brand/avatar transition) until the profile window is **ready-to-show and painted**; then the profile window is shown and the picker window is hidden in the same frame (no gap), and only then closed. Same taskbar identity (AppUserModelId) so no taskbar flicker. The pad entrance animation in the profile window continues the picker's transition (avatar + name already in place, keypad fades/slides in).
3. Same seamless rule for splash â†’ picker (picker window appears where the splash is, splash fades out over it) and for "Choose another profile" / Switch user (back to the picker without a visible window swap).
4. Failure paths: if the profile process fails to start, the picker shows an error and stays (no blank screen).
5. Prove in the app: repeat checkpoint 1 after the fix; frames must show no window gap, bounds unchanged (Â±1 px), one taskbar entry throughout. Add the harness check (fails on a gap > 1 frame or a bounds/state change) and unit tests for bounds hand-off. typecheck, full npm test, report with before/after frame strips.

## Owner additions 2026-11-10 19:28 (same startup path — do in this task)
1. **Splash still not showing in dev-5.** The earlier task (3495a) never implemented the splash minimum (no SPLASH_MIN in src/main; report doesn't mention it). The app now starts in the **picker process** (src/main/pickerRole.ts), which has no splash; the existing splash code only runs on the profile-process path. Required: on every real launch the approved splash (title, M, horizon progress bar, mirage reflection; planning/mockups/splash/splash-animation-preview.html) shows for **at least 2 s** (SPLASH_MIN_MS = 2000; static with reduced motion; never under test hooks) in the FIRST process that starts, then hands off seamlessly to the picker at the same window position (no gap). Prove it with the harness frame strip (splash visible ≥2 s).
2. **The profile picker must look like the second (dark) screen, not the first.** Make the picker use exactly the same login background, colours, brand lockup, watermark and footer as the profile process's dark login screen (one shared component/CSS, no duplicate styles), so splash → picker → keypad look like one continuous dark screen.
Owns extended: src/main/splashHtml.ts, splash timing in src/main/index.ts, picker renderer components/CSS (shared login look). Add both to the before/after frame strips and the harness check (splash ≥ 2 s; picker and pad share the same background within a small colour tolerance).
