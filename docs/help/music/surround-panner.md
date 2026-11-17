# Surround panner

A song can mix into a surround master (LCR, 5.1, 7.1 or 7.1.4). Each track then gets a panner that places it around the listener. In this version the surround mix is **folded to stereo** for playback and export, so you hear where a track sits as a stereo image; a real multichannel output and a 5.1 file come later.

> The surround panner is unfinished work: it shows only in development builds. Turn it on in **Settings → Labs → Surround panner**.

## Set the master format

1. Open the **Song** section of the Inspector (nothing selected).
2. Pick **Master format**: **Stereo** (the default), **LCR**, **5.1**, **7.1** or **7.1.4**.

Changing it is one Undo step. Going back to **Stereo** keeps every track's panner settings, so switching back to surround restores them. A song with a surround master needs this version: an older version opens it but does not save over it.

## Place a track

![The Inspector of Audio 1 in the Light theme with a 5.1 master: the round panner with the L, C, R, Ls and Rs speakers, the source just left of the front, and the Spread and Width sliders](images/surround-panner.png)

Select the track (click its name in the track list). Below **Mute** and **Solo** the panner shows a top view: the front is up, you sit in the middle, the small circles are the speakers of the master format (height speakers on the dashed inner ring for 7.1.4). The two small rings either side of the dot are the track's left and right inputs (see **Width**).

- **Drag** the dot to move the track around you. The text under the panner says where it is ("30° left", "front").
- **Keyboard**: click or Tab to the panner, then **Left / Right** turn it by 5° (**Shift**: 1°), **Up / Down** change the elevation (7.1.4 only; on the other formats they do nothing), **Home** puts it back in front. While the panner has the focus these keys only move the panner, never the playhead.
- On a small window the panner shrinks (down to about two thirds of its full size) so you can see all of it in the lower panel.
- **Elevation** (7.1.4 only): 0° is ear level, 90° straight overhead. The dot moves towards the middle as it rises.
- **Spread**: 0 % is a point source; 100 % spreads the track evenly over all speakers of its ring.
- **Width**: how far apart the left and right of a stereo track sit (60° = the left/right speaker pair).
- **LFE send** (formats with an LFE channel): how much goes to the low-frequency channel. The stereo fold drops LFE, so you do not hear it yet.

Each drag or slider move is **one Undo step** when you let go (a double-click on a slider resets it, also one step). On a locked strip the panner is dimmed and its sliders are turned off; the text under it ends in "locked" and the tooltip says to unlock the strip first.

## Automate the position

Set the track's automation mode to **Write**, **Touch** or **Latch** (the mode button on the track header or mixer strip), start playback and move the panner: the move is recorded into a lane instead of changing the fixed setting, one Undo step per move. There is one lane per control: **Surround angle**, **Surround elevation**, **Surround spread**, **Surround width** and **Surround LFE send**. In **Read** the lanes play back; the panner itself keeps showing the fixed setting.

The angle moves in a straight line in degrees: a move from 170° left to 170° right goes the long way, through the front. To go behind the listener, add a point at 180°.

A song with surround lanes plays and exports the same at any audio buffer size.

## How it sounds in stereo

- A track sits between the two speakers nearest to it, with constant power (it does not get louder or quieter as it moves).
- The fold to stereo keeps **L** and **R** as they are, puts **C** into both sides at -3 dB, puts every left speaker (surround, side, rear, height) into the left at -3 dB and every right speaker into the right, and drops LFE.
- A stereo project sounds exactly as before: nothing of the panner runs unless the master format is surround.

## Limits

- Every track enters the panner as its stereo output after the fader, so the track's own **Pan** still applies first (centre it for a clean surround position).
- No multichannel device output, no 5.1 export file, no object audio and no headphone (binaural) rendering.
- Surround lanes are made by recording a move (see above); a new lane cannot be added from a menu yet.
- Buses and returns are placed by the panner like tracks; a track sent to a bus is placed by the bus's panner.

See also [Automation](automation.md) and [Export a mix](export-wav.md).
