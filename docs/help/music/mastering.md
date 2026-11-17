# Mastering panel

The Mastering tools live under **Mixer › Tools** (or Command Search: **Mastering panel**). They edit the same Master bus as the Master strip: inserts, gain, live levels, and a loudness-matched reference compare.

## Master chain

- **Inserts** use the same strip as Effects on Master: add, bypass (●), reorder (↑ ↓), remove (×) and open an editor. Every change is one Undo step (`setInserts` on `@master`).
- **Effects on Master…** opens the full effects dialog for the Master bus.
- Plugin slots on Master stay on the Master strip path; this panel focuses built-in inserts and gain.

## Gain staging

Type a master volume in dB (or −inf). Applying it is one Undo step (`setMaster`). The Master strip fader stays in sync.

## Monitor levels

- **Peak** comes from the live engine `outputPeak` only — never a mock meter.
- **Loudness** (integrated LUFS / true peak) appears only while **Loudness and scopes** (in the Scopes box) is on. If it is off, the readout shows an honest empty state.
- **Hold mix LUFS** stores the live integrated value for the reference match.
- **Scopes** (K-meter, phase correlation, balance, mid/side, spectrum, goniometer): see [Meters and scopes](meters.md).

## Reference A/B

- **Mix / Reference** chooses which side you are comparing.
- **Match loudness** gains the reference path so its integrated level matches the mix. That gain is **monitoring only** — it never changes the project or an export.
- **Hold as reference LUFS** stores a level for the reference side (from the live reading or the held mix LUFS).
- **Reference media playback** (auditioning a reference file or track through the speakers) is **not ready** yet; the match math and toggle still work.

## Master assistant (not ready)

Style (Warm / Balanced / Open) and **Create master** stay disabled until the on-device assistant DSP is wired. Do not treat them as working controls.

## Shortcuts / Command Search

| Command | What it does |
|---|---|
| Mastering panel | Opens Mixer › Tools and scrolls to Mastering |
| Effects on Master… | Opens the Master effects dialog |
| Mastering: Mix / Reference | Toggles the compare side |
| Mastering: match loudness | Toggles loudness match |

## Limits

- No mock LUFS or peak values.
- Loudness-match gain is not written into the project.
- Platform loudness **targets** (streaming / broadcast presets) are documented in [Loudness targets](loudness-targets.md); one-click target apply is a separate surface.
- See also [Built-in effects](effects.md) and [Monitoring](monitoring.md).
