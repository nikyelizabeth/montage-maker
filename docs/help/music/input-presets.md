# Input presets and band setup

Save named input layouts per audio interface and map many device inputs to tracks before a band recording. This screen is experimental: turn on **Input presets and band setup** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.12 release ships it.

## Use it

1. Open Music Studio, open a real input in [device setup](devices.md), then open the mixer recording strip.
2. Choose **Band setup…** (only when the Labs flag is on).
3. Name each input, pick a colour, optionally pair consecutive monos into stereo, set monitor and arm.
4. Choose **Create tracks from inputs** — tracks are created or renamed in one undo step, and the recorder is configured to those channels.
5. To reuse the layout later, enter a preset name (for example `Scarlett: Vox on 1, Guitar on 2`) and **Save preset**. Presets are stored for the current interface only.

Protected projects still record encrypted audio; this dialog does not write plaintext takes.

## Shortcuts

No dedicated global shortcut. Use the **Band setup…** control under the recording inputs.

## Limits

Up to 16 inputs in the grid (device may expose more). Hardware monitoring needs device support; otherwise choose Software or Off. Apply a preset by loading it, then **Create tracks from inputs**.
