Task: MP3d-subtitle-audio-tracks · Result: partial (protected items deliberately excluded)

Full report: see planning/REPORT.md at commit 6dde7f8.

Summary: audio track menu (extracted AAC copy in the proxy cache, played in sync with the muted video), subtitle menu (embedded text tracks and sibling .srt/.vtt, cues on a text track), size S/M/L, commands `player.audioTrack` (Shift+A) and `player.subtitles` (T). Typecheck clean, full npm test 1790 pass / 0 fail, in-app check 12/12.
Deviations: no tracks for protected items (nothing extracted for them); cues go onto a text track instead of a `<track src>` because the page CSP blocks blob URLs; `audioTracks` engine path not exercisable in Electron.
