# Offline processes

Change the sound of one audio clip with a list of processes that are **rendered from the original audio**. The list stays on the clip, so you can come back later, change a number, switch a process off, reorder it or remove it. The original file is never rewritten.

## Use it (always on)

1. Select an audio clip in Music Studio → Arrangement.
2. In the Inspector, open **Offline processes**.
3. Pick a process in **Process** and press **Add process**. It goes to the end of the list with a starting value you can change. Command Search (Ctrl K) also finds **Offline processes: Add process**.
4. Adjust the numbers, switch a process on or off with its switch, or use the ↑ / ↓ / × row actions. Nothing is rendered yet; **Apply processes** becomes available.
5. Press **Apply processes** (or run **Apply processes** from Ctrl K). The clip is rendered from its original audio through every switched-on process, in list order. **Activity** shows progress and **Cancel**.
6. **Reset** removes every process and plays the original audio again (no render).

![Offline processes in the Clip Inspector (Mirage)](images/offline-processes-mirage.png)

![Offline processes (Light)](images/offline-processes-light.png)

![Offline processes (High contrast)](images/offline-processes-hc.png)

Each Apply or Reset is **one Undo** step; Undo brings the clip back to how it sounded before.

## Processes

| Process | What it does | Setting |
|---|---|---|
| Normalize | Scales the clip so its loudest peak reaches the target | Peak (dB) |
| Gain | Changes the level by a fixed amount | Gain (dB) |
| Reverse | Plays the clip backwards | none |
| Fade in / Fade out | Equal-power fade at the start or end | Length (s) |
| Remove DC offset | Centres the waveform on zero | none |
| Silence | Mutes a time range inside the clip | From / To (s) |
| Pitch shift | Changes pitch without changing length | Pitch (semitones) |
| Time stretch | Changes length without changing pitch | Stretch (× length) |

Order matters: for example Normalize after a Gain gives a different result than before it.

## Limits

- A clip that already has a clip **stretch** cannot be processed offline; remove the stretch first. The Inspector says so.
- Pitch shift and Time stretch use the same engine as clip stretch and its quality levels.
- MIDI clips have no offline processes.

## Live = offline

The rendered result is what plays and what Mix / Export writes, so playback and export agree sample for sample. The audio thread never runs the processes.

## Protected projects

Rendered audio of a protected project is kept encrypted; no plaintext temporary audio is written.
