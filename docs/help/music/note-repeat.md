# Note repeat and 16 levels

While a pad or key is held, Mirage can retrigger that note at a musical rate with swing and gate. **16 levels** spreads one sound across sixteen pads by velocity, pitch or filter amount. This is experimental: turn on **Note repeat and 16 levels** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.14 release ships it.

## Use it

1. Enable **Note repeat and 16 levels** in Settings → Labs.
2. Open Music Studio → Keyboard (or search **Note repeat…** in Ctrl K).
3. Turn **Note repeat** on. Choose a **Rate** (for example 1/16), **Swing (%)**, **Gate (%)**, and whether **Velocity follow** uses the pad press velocity.
4. Hold a pad or key: repeats fire on the host clock at the project tempo (not on the audio thread).
5. Set **16 levels** to Velocity, Pitch or Filter to map one base sound across the sixteen pads. Off keeps a single mapping.

Settings are remembered for the session (Labs prefs). They do not rewrite the project file and do not create an undo step. Protected projects stay encrypted; note events only go through the existing instrument / keyboard sink.

![Note repeat panel with rate, swing, gate and 16 levels](images/note-repeat.png)

In-app Help (Ctrl K → HELP) covers it under **Music, mixer and EQ** (search “note repeat”).

## Shortcuts

No dedicated global shortcut. Use the Keyboard inspector or Ctrl K when Labs is on.

## Limits

- Scheduling uses host timers driven by project tempo. Real-time audio-thread repeat (if needed for zero-jitter performance) is a separate native follow-up.
- Rates: 1/4, 1/8, 1/8T, 1/16, 1/16T, 1/32.
- 16 levels filter mode publishes a 0..1 amount for the UI / instrument to apply; it does not open a separate filter editor.
