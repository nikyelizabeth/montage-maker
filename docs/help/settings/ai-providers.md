# AI providers

Montage Mirage can use more than one AI provider. Providers are registered in a shared list with a **capability matrix** (tools, vision, audio, streaming, and context size). The app never silently routes a request to a different provider when one cannot do what you asked.

## Settings (Preferences → Advanced → Online AI)

Open **AI provider settings…** from Command Search (Ctrl K), or open Preferences → Advanced → Online AI.

![Online AI settings: Use online AI, privacy notice, provider and key](images/provider-settings-mirage.png)

- **Use online AI** — off by default (local AI only). When off, Ask online stays hidden; local models (if you installed any) still work. Turning it on asks you to confirm that your provider may charge you. Montage Mirage does not set a spending limit with the provider — use their billing console for a hard cap.
- **Saved providers** — chips for each adapter that has a sealed key in this profile (ids only; keys are never shown).
- **Provider** — shipped adapters only: OpenAI-compatible, Anthropic, and Google Gemini. Unfinished providers stay hidden.
- **OpenAI-compatible host** — OpenAI, DeepSeek, or a custom https (or localhost) base URL.
- **Privacy notice** — short data-handling text for the host you chose (not legal advice). Read your provider’s policy before sending project text.
- **Key** — pasted into a field that is cleared after Save. The key is sealed on this computer for this profile only; it is never written into a project file and is never shown again.
- **Remove this provider** — clears only the selected adapter’s key. **Remove all keys** clears every saved provider key for this profile.
- **Test connection** / **Refresh models** — shown only for OpenAI-compatible when a key is saved or pasted. Both are opt-in: nothing is fetched until you click. Addresses must pass the app’s endpoint policy (public https or this computer). Discovered model ids can be clicked to fill the Model field.

Each Ask online request may use up to about 700 output tokens. Your provider bills you under their own plan. Montage Mirage does not meter spend and never shows a fake cost gauge.

## What works today

- OpenAI-compatible, Anthropic, and Google Gemini text adapters for the optional cloud assistant (L7).
- Text questions only: no tools, vision, audio, or streaming on these adapters yet.
- Per-provider revoke and OpenAI-compatible connection test / model refresh from Online AI settings.

## Privacy and safety

- Nothing is sent until you see the exact outgoing text and choose Send.
- Protected project text is refused for cloud until an approved safe path exists.
- Local models (downloadable runtimes in the model manager) stay separate from this cloud provider list. See [Local models](local-models.md) for catalogue identity and the VRAM/RAM advisory.
- Keys never leave the main process after Save; list/status payloads never include the key text.

## Related

- [Export estimate and the AI button](../video/export-estimate-and-assistant.md)
- [AI music](../music/ai-music.md) — generation stays **hidden** in this build (no verified commercial+permissive provider); not the same as Online AI text.
