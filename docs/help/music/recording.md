# Record audio and keep recovered takes

The recorder captures armed inputs, shows their meters and keeps interrupted audio for recovery. Use [device setup](devices.md) to open a real input first.

## Use it

1. In Music Studio, choose **Set up inputs**, or **Set up stereo pairs** when your device offers them.
2. Arm each input with its **R** button. **M** enables software monitoring; avoid feedback between speakers and the microphone.
3. Choose **Record**. Watch the input/CLIP and lost-frame indicators. Choose **Stop recording** when finished; do not use a transport view change as a substitute for Stop.
4. An ordinary completed take becomes clips in one undo step. Save and reopen to verify it. If recovery is offered after an interruption, prefer **Keep recovered audio**; locked protected takes must be unlocked first. **Discard** removes the take, so keep it unless you deliberately want that loss.

## Shortcuts

Use the visible Record/Stop recording controls; no dedicated global Record shortcut is documented here. Transport Space is play/stop music, not permission to assume capture is stopped.

## Limits and troubleshooting

Protected recordings are stored encrypted, but adding protected takes to the arrangement is currently unavailable. They remain recoverable; do not look for a plaintext workaround. Input timing is not yet compensated for latency. Count-in/pre-roll, comp/take-selection editing and physical multichannel/device-unplug coverage are incomplete. Software monitoring adds device latency.

If there is no input, open one in device setup. If capture reports lost frames/error, stop safely and retain the recovered data; do not treat a partial take as a clean recording. Lock, quit and sign-out coordinate a safe stop; after restart check recovery rather than assuming recording automatically resumed. Keep originals when protection conversion offers that option; deletion requires a separate explicit confirmation and safety checks.

The current development build fixes a final encrypted-flush failure when locking an app-encrypted profile during recording. Captured audio remains locked until you unlock; check **Keep recovered audio** afterward. The isolated native test-hook capture below recovered its entire one-second stereo take and stayed stopped after unlock. Physical input and power-loss behavior still need separate checks.

![Actual Music Studio after encrypted capture, lock and unlock](images/recording-after-lock.png)

## Interface levels and evidence

Use current visible controls; three-level complexity is planned. The real fixture-only screenshot on [Music basics](basics.md) shows the current protected-placement/latency limit.1.6.6 QA verified capture/recovery/lock/protection subflows, not every input device or a completed whole musician journey. No new recording was faked for this page.
