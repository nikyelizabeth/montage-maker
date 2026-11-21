# Scheduled recording (delay and interval)

Status: the controls sit with **Record your screen** and are **switched off in normal builds**. Only a development build with the capture flag turned on shows them. Nothing on this page is available in a release yet. Real timer soaks on a physical screen have not been run (owner not present).

## Where it is (when switched on)
**Edit → Preferences…** (or **Settings**), then **Cameras & capture**, in the screen-recording block. Ctrl K: **Scheduled recording…**.

## Delay
1. Choose **Delay** and a wait of **3 s**, **5 s** or **10 s**.
2. Press **Arm delay**. A visible countdown stays on screen (for example “Recording starts in 5 seconds”).
3. Press **Cancel timer** before it reaches zero to leave no recording.
4. When the timer fires, choose the screen in the system dialog. Cancel there records nothing. If recording starts, the usual **Recording your screen** line with **Stop** stays visible.

## Interval
1. Choose **Interval** and how often (seconds or minutes).
2. Press **Arm interval**. The panel shows when the next attempt is due.
3. Each time the timer fires, the same screen dialog and recording rules apply. **Cancel timer** stops further attempts. **Stop** ends a recording that already started.

## Privacy
- Arming is always a deliberate click. Timers never arm themselves.
- Cancelling before the first fire leaves no capture on disk.
- Applying a capture profile never arms a timer and never starts recording.
- There is no silent background capture: while a timer is armed the countdown is visible, and while recording the indicator and Stop stay available.

## Not done yet
- Advanced time-lapse UI (speed presets, long multi-hour soaks).
- Real-device timer soaks with the owner present.

## Screenshot
![Scheduled recording controls in Settings](images/capture-schedule-mirage-1366x768.png)
