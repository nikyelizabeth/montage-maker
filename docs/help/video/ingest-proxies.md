# Ingest proxies (binding)

When the Library **prepare** step builds a proxy for an item, Montage Mirage can record a **proxy binding**: the original’s content hash (SHA-256), size, optional reel and start timecode from the file probe, and the proxy’s name/size/hash. Bindings live in the proxies folder (`bindings.json`). They help find the right proxy after a rename and check that the original still matches.

There is **no** separate “Make ingest proxies” window in this build. Proxies use the existing Library prepare / proxy pipeline. Binding is automatic when prepare has a usable content hash.

## What is recorded

- **Original identity** — SHA-256 of the source bytes (same family of hash the [card offload](card-offload.md) report uses) plus size.
- **Reel / start timecode** — from media tags when the probe finds them (`reel_name`, `timecode`). Malformed timecode is dropped.
- **Proxy identity** — file name, size, SHA-256 after prepare.

If the asset has no hash, or the stored hash is stale for the current source, **nothing is bound** (prepare still succeeds).

## Limits

- **Protected items** never get a plaintext binding record.
- Binding does **not** replace [Conform to originals](../library/conform-to-originals.md) (offline → online Library locations) or [slow-motion conform](slow-motion-conform.md).
- There is no harness screenshot of a dedicated proxies dialog — none exists. Evidence is unit tests (`test/ingest-proxies.test.ts`) and the prepare path reports (IN-proxies / IN-proxies-b / IN-proxies-c).

## Related

- [Offload a card](card-offload.md)
- [Sync camera clips](ingest-sync.md)
- [Conform to originals](../library/conform-to-originals.md)
- [Timeline interchange](interchange.md) — OTIO / FCPXML / EDL / XML (AAF not available)

## Evidence

IN-proxies family (2026-11-22): pure binding helpers + prepare wiring + reel/TC probe fields. No UI shot.
