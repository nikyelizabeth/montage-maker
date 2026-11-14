# Optional sound packs

Music Studio. Optional sound packs add large sample sets without growing the factory sound library that ships with the app. The factory library stays usable with **no packs installed**. Packs are separate from protected Library media.

## Factory size

The factory sound library targets about **250 MB** compressed (up to **500 MB** only when measured quality needs it). Larger content belongs in optional packs you install when you want them.

## What you can do now

- **Import a pinned pack from a local zip** — the app checks the archive size and SHA-256 against the built-in catalogue pin. A mismatch is refused; nothing is installed.
- **Verify** an installed pack by re-checking each file hash and the pack licence digest.
- **Remove** a pack only after you confirm. Remove deletes that pack’s folder under your sound library root only — never factory content.

Remote download of packs is **not configured** in this build (no hosting or CDN). A later release may enable a pinned HTTPS source; until then, use a local zip that matches the catalogue pin.

## Licences

Only **CC0 1.0** and **self-made** packs are accepted. Each installed pack stores a **licence digest** (checksum of the licence id and NOTICE text) so a later change to the licence files fails verify. Attribution-required packs stay refused until credits support is ready.

## Related

- [Sampler — index a sample pack](sampler.md) (read-only `pack.json` index of a folder you already have)
- [Presets](presets.md)
