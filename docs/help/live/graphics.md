# Live graphics (in development)

Live graphics add a **new** scene with text overlays (lower third, name tag, scoreboard, timer, ticker, and optionally now playing). They reuse Live text sources — there is no second text engine. Live Studio stays behind the development flag.

No screenshot yet: the in-app harness is paused for this build.

## How to use it

1. Open the Live page and find **Graphics**.
2. Pick a **Graphic**: Lower third, Name tag, Scoreboard, Timer, Ticker, or (when Music Studio is on) Now playing.
3. Fill the fields (name / subtitle, home / away, seconds, or ticker items separated with `|`).
4. Press **Add graphic**. Live adds a new scene and new text sources. It never edits your existing sources. One Undo of the scene set reverses the apply.

## Kinds

| Graphic | Typical fields |
|---|---|
| Lower third | Name / headline + subtitle |
| Name tag | Name |
| Scoreboard | Home + Away (scores start at 0) |
| Timer | Seconds (counts down) |
| Ticker | Items separated with `\|` |
| Now playing | Title + artist (needs Music Studio on) |

Text is plain and sanitised (no URLs, markup or hidden characters). A protected brand logo path is never embedded in the scene.

## Limits today

- Locked profiles refuse graphics.
- Now playing needs Music Studio; without it the option is hidden or refused with a plain reason.
- Brand kit (shared logo/fonts) is not shipping yet; graphics use the built-in Live style.
- Live Studio is not on in ordinary installed apps.

## What it will never do without you

- Replace or silently rewrite existing scenes.
- Embed a protected logo path into a scene set.
