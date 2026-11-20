# Local models

Montage Mirage keeps **local** language models on this PC, separate from optional **cloud** providers under Online AI. The model manager is the single catalogue for downloadable local weights and runtimes.

## Settings (Preferences → Advanced → Local models)

Open **Local models…** from Command Search (Ctrl K), or open Preferences → Advanced → Local models.

![Local models: catalogue identity, VRAM advisory, Discover](images/la-controls-mirage.png)

- **Identity** — Online AI shows whether this profile is **Local only** or **Online AI on**. Local only hides cloud send controls; sealed keys stay stored until you remove them.
- **Installed / catalogue (local)** — rows from the model manager (for example the built-in Qwen assistant weights and llama.cpp runtimes), each labelled **Local**. After you tap **Discover**, compatible ids found on Ollama or LM Studio can appear here as extras; they are never written into the model manager catalogue.
- **Optional local runtimes** — Ollama and LM Studio can run on this PC. Use **Discover** (both defaults) or **Test Ollama** / **Test LM Studio** when you choose — probes use loopback only (`127.0.0.1`) and never scan the LAN. Nothing is probed until you tap a button.
- **Built-in llama-server** — status only; the process starts when you use the local assistant, not from Discover.
- **VRAM / RAM advisory** — honest size and measured RAM notes for the built-in assistant. The app does **not** read GPU VRAM and never shows a fake VRAM gauge. The notice is advisory only and never blocks export or recording.

Download or remove assistant weights from the AI panel’s **Download assistant model** dialog (same catalogue).

## Optional enhance model packs

The same model-manager catalogue lists **optional** enhance weights under **Optional enhance packs** on this page. They are **not** part of the installer and are **never** downloaded at start-up or in the background — only when you tap **Download**:

| Pack | About | Approx. size | Licence (summary) |
|---|---|---|---|
| Real-ESRGAN x4 | Still / frame upscale (×4) | ~64 MB | BSD-3-Clause code; weights on-demand with a legal-packet note |
| RIFE v4.9 | Frame interpolation / slow motion | ~20 MB | MIT (code and weights) |

While a pack downloads you see progress and can **Cancel**. A cancelled or interrupted transfer keeps a partial file and **resumes** from where it stopped the next time you download (HTTP Range). The pack is only activated after the full file matches its pinned size and SHA-256; a hash mismatch, disk-full refuse, or cancel leaves the last verified pack on disk unchanged. **Remove** deletes the pack folder.

Still and video enhance **jobs** (apply upscale / interpolate in a project) are not in this version yet — this page only installs verified weights. Public model files live in the machine-wide models folder (not inside a profile); decoy and locked sessions cannot manage models.

**Platforms:** download / resume / verify tested on Windows. macOS and Linux paths use the same Node code but are unverified in this task.

## Related

- [AI providers](ai-providers.md) — Online AI, keys, privacy notices
- [Export estimate and the AI button](../video/export-estimate-and-assistant.md)
