# Generators

Generators are built-in timeline clips that need **no media file**: colour bars, solid and gradient mattes, a countdown leader, and a **credits roll/crawl**. Place them from the Library toolbar (**Generators**) or Ctrl K (*Insert colour bars*, *Insert solid colour*, *Insert gradient matte*, *Insert countdown leader*, *Insert credits roll*). They sit on a video lane like any other clip.

## Kinds

| Generator | Picture | Sound |
|---|---|---|
| Colour bars | SMPTE or EBU (PAL 75%) bars, optional on-picture label | Optional 1 kHz tone at **−18 dBFS** |
| Solid colour | One colour matte | Silent |
| Gradient matte | Two-colour gradient (angle in degrees) | Silent |
| Countdown leader | Black with a large second number | Optional beep each second; optional **2-pop** when the number is 2 |
| Credits roll | Rolling or crawling title / role / name rows (see [Credits roll and crawl](credits-roll.md)) | Silent |

Tone and beeps are mixed the same way as a clip’s own sound (export uses FFmpeg `sine`; never the real-time audio engine). A video-only project stays video-only until you add a generator that has tone.

**Preview vs export:** colour bars in the Preview are an **approximate** stripe pattern so editing stays light; **export** encodes exact `smptebars` / `pal75bars`. Solid colour, gradient and countdown match preview and export (same descriptors).

## Inspector

Select a generator clip to change its parameters (colour, bars standard, tone/label, gradient ends and angle, countdown from / beep / 2-pop). Disable (V) still turns the clip into a black / silent filler without removing it.

## Older builds

Projects that use generators stamp `requires: core-edit-generators`. Older builds that do not know generators open the file but refuse to save over it. An unknown generator kind in this build shows a clear **Missing generator** slate instead of silent black.

## Screenshots

Colour-bars clip on the Video lane (selected), with Properties › Selection showing the Generator group (Mirage). Light and High contrast variants of the same layout.

![Generators — Mirage](images/ce-generators-mirage-1366x768.png)

![Generators — Light](images/ce-generators-light-1366x768.png)

![Generators — High contrast](images/ce-generators-hc-1366x768.png)

Ctrl K filtered on “Insert” lists the generator commands (colour bars, solid, gradient, countdown; credits roll also matches).

![Generators — Ctrl K Insert](images/ce-generators-ctrlk-insert-1366x768.png)

Unknown generator kind: **Missing generator** slate in the Preview.

![Generators — Missing slate](images/ce-generators-missing-1366x768.png)
