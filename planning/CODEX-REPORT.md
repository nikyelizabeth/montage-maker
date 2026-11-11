# REVIEW-1.6.10

Agent: claude-opus
Result: done

Journey status: no journey change (read-only review; no product code changed).

Full report: planning/reports/REVIEW-1.6.10.md.

Reviewed: MX5-strip-inserts-sends-gr (haiku, partial) -> needs change (follow-up texts); PQ5-linux-package-publish (sonnet, partial) -> needs change (3553a).
Blockers: B1 queue files MX5a/b/c/c1, 35201a, 3553a still say Release 1.6.10 although the manager moved plugins/packaging to 1.6.11 (traceability row too); B2 Linux packages ship no ffmpeg/ffprobe (package.json:100-102 excludes them; report claims ffmpeg-static provides it) and the owner FFmpeg option A needs a self-built Linux ffmpeg.
Also: release-platforms.yml uploads to the source repo, not montage-maker-releases (updater feed); plugin-reported GR and slot->plugin editor have no owning task; MX5b order wording inconsistent; MX5* file names sort after 1.6.11 release.

Follow-up: planning/queue/3511z0a-FIX-REVIEW-1.6.10-followups.md (sonnet, planning/docs only).
Manager: rename MX5* queue files to 3551* prefixes; RELEASE-MAP.md:10 1.6.10 row is stale.
