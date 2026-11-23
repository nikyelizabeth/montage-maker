# Live captions (in development)

Live captions are part of Live Studio, which stays behind the development flag. They are **off until you opt in**. Speech stays on this computer; nothing is sent to a caption service by this build.

No screenshot yet: the in-app harness is paused for this build.

## How to use it

1. Open the Live page and find **Captions**.
2. Turn on **Live captions**. That is the opt-in; the panel stays empty until you do.
3. When a speech model is installed and the session is unlocked, the badge shows **Ready**. Otherwise it says **Unavailable** with a short reason (locked, protected source, or model missing). Mute shows **Muted** instead.
4. Pick a **Language** (Automatic, English, Spanish, French or German).
5. Use **Mute captions** to stop new cues, or **Hide captions** to keep producing them without showing them. Mute and hide always win over the overlay.
6. Adjust **Size**, **Position** (top / middle / bottom) and **Background box**. **Undo style** restores the last style change.

## What is built

- Cue text is sanitised plain text only. Anything that looks like a stream key or ingest URL is dropped before it can reach the overlay or a log.
- At most a few short cues stay on screen; cues clear when you press **Stop**.
- Opt-in, mute/hide, language and style choices are **session-only** in this build (they reset when you leave Live). Cue text is never a project field.

## Limits today

- Live audio feed into the captioner is still thin: do not treat captions as production-ready speech-to-text.
- The program overlay (burned-in cues on the Live preview) is **coming later** — the inspector and caption service are in place; cues are not drawn on the program frame yet.
- Protected sources and locked sessions refuse captions rather than copy protected media into a transcript path.
- Hardware / real-mic accuracy is **untested** unless an OWNER-PRESENT run recorded otherwise.
- Live Studio is not on in ordinary installed apps.

## What it will never do without you

- Opt in, download a model, or start listening by itself.
- Send spoken audio or cue text over the network for captions.
