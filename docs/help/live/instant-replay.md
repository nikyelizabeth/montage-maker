# Instant replay (in development)

**Instant replay** keeps the latest seconds of the Live program recording so you can preview or save them as a new recording. Live does **not** own a second buffer: it drives the one encrypted Capture ring through the shared capture replay commands. Live Studio stays behind the development flag.

No screenshot yet: the in-app harness is paused for this build.

## How to use it

1. Open the Live page and find **Instant replay**.
2. Tick **Keep last** and pick **Seconds** (15, 30, 60 or 120).
3. Press **Record program** so the buffer can fill. The badge shows **BUFFERING** while recording with Keep last on.
4. **Preview last** shows how many seconds/chunks would be kept (counters only — never raw footage in the panel).
5. **Save last** writes a new recording id and leaves the live recording running. A macro pad **replay** action uses the same save path.
6. Live **Stop** clears the preview; turning Keep last off also clears it. The buffer itself stays with Capture.

## When buttons stay off

| Reason | Message |
|---|---|
| Keep last off | Turn on Save last to keep the latest seconds. |
| Privacy curtain | Unlock to use replay. |
| Not recording | Press Record to start filling the buffer. |
| Empty buffer | The buffer is still empty. |

## Limits today

- Replay shares Capture’s byte/time limits; a disk limit may truncate the hold.
- The panel never shows picture frames of the buffer — only budgets and notices.
- Live Studio is not on in ordinary installed apps.

## What it will never do without you

- Enable Keep last or Save last by itself.
- Stop the live recording when you save a replay clip.
- Hold an unencrypted copy of protected capture outside the Capture ring.
