# Synced sample preview

Preview loops in the Loop browser stretched to the project tempo and transposed to the project key, using the same stretch engine as Apply stretch. This is experimental: turn on **Synced sample preview** under Settings → Labs (private-dev builds). It stays off by default until the 1.6.14 release ships it.

## Use it

1. Enable **Synced sample preview** in Settings → Labs.
2. Open **Tools → Loop browser…** (or search **Synced sample preview…** in Ctrl K).
3. Pick a loop. Use **Sync tempo** when the loop lists a BPM, and **Sync key** when the loop has a key tag (for example `key:C` or `Am`) and the project has a key signature.
4. Press **Play**. With sync on, Mirage renders a temporary stretch of the loop (the open project is not changed and there is no undo step). With sync off, the original file plays.

Protected projects keep preview audio on the sealed derive path; nothing is written as plaintext. Dropping the loop onto the arrangement still places the original; apply Stretch & pitch on the clip if you want a lasting stretch.

![Synced sample preview toggles in the Loop browser](images/sample-preview.png)

In-app Help (Ctrl K → HELP) covers it under **Music, mixer and EQ** (search “synced sample preview”).

## Shortcuts

No dedicated global shortcut. Use the Loop browser or Ctrl K when Labs is on.

## Limits

- Sync tempo needs a known loop BPM; Sync key needs both a loop key and a project key signature.
- Stretch ratio stays within the engine limits (0.25×–4×); pitch within ±24 semitones.
- Preview does not rewrite Library or pack files.
