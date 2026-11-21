# Game capture

Game capture records a full-screen or borderless game using only the capture features built into Windows (Windows Graphics Capture, with desktop duplication as the fallback).

## What it does not do
- It does not inject into or hook the game, draw an overlay, or use a driver. Anti-cheat systems see an ordinary screen recorder.
- It does not work around protections. If Windows will not share a title (for example exclusive full screen or protected content), you see a notice and nothing is recorded. Try borderless windowed mode, or record the whole screen.

## Recording
1. Pick the game as the source.
2. Choose Record. Recording starts only when you choose it, and the recording indicator and Stop stay visible the whole time.
3. If Windows takes permission back or the display disconnects, recording pauses with a notice. What was already saved is kept.

Saving, markers and Save last work the same as for screen recording (see [Recording](recording-core.md)).

## Platform status
- Windows: supported. The automated checks use a stand-in device; a real-title run was not done yet (real-device evidence deferred, owner not present).
- macOS and Linux: unverified. Use screen or window capture there.
