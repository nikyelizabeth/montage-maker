# Scene and shot detection

Find hard cuts and gradual transitions in a Library video. Detection runs on your computer with FFmpeg (scene-score and histogram tiers). Nothing is uploaded. Results stay on the Library item with its other analysis (the shared analysis cache) — never in a separate scene database.

This is an **opt-in** job (journey **J4** ingest): it does not run at install, and it does not start by itself for every import. You start it when you choose to analyse scenes for a clip. Progress is reported while the job runs (hard-cut pass, then gradual pass, then save). Cancel stops the job and leaves the item unchanged — no half-written scene report.

## What you get

- **Hard cuts** — abrupt shot changes (acceptance: within one frame of a known cut on fixtures).
- **Gradual transitions** — fades and similar soft changes (recorded tolerance band for the midpoint).
- Shot times on the item (`scenes`) plus a typed scene-detect report for later apply (markers / subclips without re-encoding — see the apply step when that ships).

Protected Library folders keep scene reports with the item’s encrypted index, same as other analysis. They never go in the shared plaintext cache.

## Apply

Turning detections into timeline markers or subclips is a separate step. Originals are never re-encoded or overwritten by detection alone.

## Related

- [Smart search](smart-search.md) — Library search can use shot boundaries once they are on the item.
- [Search everything](search-everything.md) — federated search over Library signals.
