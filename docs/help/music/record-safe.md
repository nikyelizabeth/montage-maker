# Record-safe and record-on-signal

Lock a track so it cannot be armed, or arm it so recording waits until the input crosses a level (keeping a short pre-roll before the attack). This is experimental: turn on **Record-safe and record-on-signal** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.14 release ships it.

## Use it

1. Enable **Record-safe and record-on-signal** in Settings → Labs.
2. Select an audio track and open its Track Inspector (or search **Record-safe…** in Ctrl K).
3. **Record-safe** — when on, the track cannot be armed. Turn it off before recording.
4. **Record on signal** — when on, an armed take waits until the input crosses **Threshold (dB)**, then keeps audio from that point minus **Pre-roll (samples)** so the attack is not cut.
5. Each switch or value change is **one undo step**. **Clear signal settings** removes the record-on-signal fields from the track.

Protected projects keep takes encrypted the same way as ordinary recording. These controls are project data only; they do not write plaintext audio.

![Record-safe and record-on-signal in the Track inspector](images/record-safe.png)

In-app Help (Ctrl K → HELP) covers it under **Music, mixer and EQ** (search “record-safe”).

## Shortcuts

No dedicated global shortcut. Use the Track Inspector or Ctrl K when Labs is on.

## Limits

- Audio tracks only.
- Threshold range −96…0 dB; pre-roll 0…480 000 samples.
- The control plane plans the keep-from sample; the audio service must honour the window when record-on-signal is wired end-to-end (native follow-up if needed).
