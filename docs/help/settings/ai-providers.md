# AI providers (registry)

Montage Mirage can talk to more than one AI provider at once. Providers are registered in a shared list with a **capability matrix** (tools, vision, audio, streaming, and context size). The app never silently routes a request to a different provider when one cannot do what you asked.

## What works today

- **OpenAI-compatible** and **Anthropic** text adapters for the optional cloud assistant (L7).
- Text questions only: no tools, vision, audio, or streaming on these adapters yet.
- Your API key stays sealed on this computer; it is never written into a project file.

A settings screen for managing several providers at once is not finished yet. Until it ships, cloud stays available through the existing assistant cloud controls when your profile allows it.

## Privacy and safety

- Nothing is sent until you see the exact outgoing text and choose Send.
- Protected project text is refused for cloud until an approved safe path exists.
- Local models (downloadable runtimes in the model manager) stay separate from this cloud provider list.

## Related

- [Export estimate and the AI button](../video/export-estimate-and-assistant.md)
