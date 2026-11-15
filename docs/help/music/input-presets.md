# Input presets and band setup

Save named input layouts per audio interface and map many device inputs to tracks before a band recording. This screen is experimental: turn on **Input presets and band setup** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.12 release ships it.

## Use it

1. Open Music Studio, open a real input in [device setup](devices.md), then open the mixer's **Tools: recorder, monitoring, ...** section.
2. Choose **Band setup…** there, or press Ctrl K and type "Band setup" (only when the Labs flag is on and an input is open).
3. Name each input, pick a colour (shown as a swatch and a name such as Red or Blue), set monitor (Off or Software) and arm.
4. Pairing: each row says **Mono** or **Stereo 1+2**. On a mono row, **Pair with next** joins it with the next mono input into one stereo track; on a stereo row, **Split** returns two mono inputs. The last row cannot pair (its tooltip says why).
5. Choose **Create tracks from inputs**. Existing audio tracks are renamed and missing ones are created ("Set up 3 tracks (renamed or created)") in one undo step, and the recorder is configured to those channels.
6. To reuse the layout later, enter a preset name (for example `Scarlett: Vox on 1, Guitar on 2`) and **Save preset**. Presets are stored for the current interface only.

The **i** button next to the heading explains the undo step and encryption in short.

Protected projects still record encrypted audio; this dialog does not write plaintext takes.

## Shortcuts

No dedicated key. Use **Band setup…** in the mixer's Tools section or Ctrl K.

## Limits

Up to 16 inputs in the grid (device may expose more). Hardware monitoring needs device support; otherwise choose Software or Off. Apply a preset by loading it, then **Create tracks from inputs**.
