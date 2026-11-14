# Task
Status: proposed
Model: opus
Agents: claude-opus
Id: R17-dvd-video-export
Release: 1.6.17
Requested: 2026-11-13 (Owner 2026-11-13 00:57 PT: DVD-Video yes, Blu-ray video out)
Lane: A
Size: large (split into 4-6 tasks when promoted)
Depends: R12b-burn-data-disc
Owns: DVD-Video export (MPEG-2 + AC-3/LPCM encode via FFmpeg LGPL build, our own VOB/IFO authoring), DVD menu template, test/, docs/help
Must-not-touch: native/third_party (no GPL authoring tools such as dvdauthor in proprietary builds)
Start-NOW: no

# Goal
Export a timeline as a real DVD-Video that plays in DVD players: NTSC/PAL, 4:3/16:9, MPEG-2 within DVD bitrate limits (2-pass), AC-3 or LPCM audio, chapters from timeline markers, a simple menu (title + chapter buttons, still background, highlight colours), our own VIDEO_TS (IFO/BUP/VOB) writer, then burn via the disc service or save as ISO/VIDEO_TS folder.
Licence: MPEG-2 video and AC-3 patents have expired; confirm with the licence check before build; FFmpeg encoders from our LGPL build only. Blu-ray video is OUT (owner).
# Tests
IFO/VOB structure validator, plays in a reference player headless (ffprobe/our checker), chapter accuracy, bitrate ceiling. Hardware burn behind MM_REAL_DISC_TESTS=1.
