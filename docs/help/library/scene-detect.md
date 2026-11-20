# Scene and shot detection

Find hard cuts and gradual transitions in a Library video. Detection runs on your computer with FFmpeg (scene-score and histogram tiers). Nothing is uploaded. Results stay on the Library item with its other analysis (the shared analysis cache) — never in a separate scene database.

This is an **opt-in** job (journey **J4** ingest): it does not run at install, and it does not start by itself for every import. You start it when you choose to analyse scenes for a clip. Progress is reported while the job runs (hard-cut pass, then gradual pass, then save). Cancel stops the job and leaves the item unchanged — no half-written scene report.

## What you get

- **Hard cuts** — abrupt shot changes (acceptance: within one frame of a known cut on fixtures).
- **Gradual transitions** — fades and similar soft changes (recorded tolerance band for the midpoint).
- Shot times on the item (`scenes`) plus a typed scene-detect report for later apply (markers / subclips without re-encoding — see the apply step when that ships).

Protected Library folders keep scene reports with the item’s encrypted index, same as other analysis. They never go in the shared plaintext cache.

## Apply

When scene cuts are on a Library item, open the project Media library, select the linked clip, and choose **Apply detected shots…**. That runs one undoable operation (`scenes.apply`) which:

- Adds named **subclips** for each shot range (source In/Out on the same file — no re-encode, no sidecar).
- Adds **timeline markers** at each cut time (montage clock).

Apply is additive: existing subclips and markers stay. Undo takes the whole apply back in one step. Save and reopen keep the new project data. The original media file is never overwritten or re-encoded.

![After apply (save/reopen)](images/nf3-apply-after-reopen.png)

## Library shot filter

In Library smart search, open the attribute chips and turn on **Shots**, or type `shot` / `shots` in the search box. That keeps items that already have shot-boundary analysis (including single-shot clips). The older **Scenes** chip still means “has scene changes” only.

## Related

- [Smart search](smart-search.md) — Library search can use shot boundaries once they are on the item.
- [Search everything](search-everything.md) — federated search over Library signals.
