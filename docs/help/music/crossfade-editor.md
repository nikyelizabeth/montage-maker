# Crossfade editor

Edit the crossfade between two abutting or overlapping audio clips: shape, length, symmetric or asymmetric edges, and an option to snap cuts to zero crossings. This is experimental: turn on **Crossfade editor** under Settings → Labs (private-dev builds) once that Labs row is registered. It stays off by default until the 1.6.13 release ships it.

## Use it

1. Enable **Crossfade editor** in Settings → Labs (when available).
2. In Music Studio → Arrangement, select two audio clips that overlap or touch end-to-end on the same track.
3. Open **Crossfade…** from the clip/edit menu (mounted when Labs is on).
4. Choose **Equal gain** (linear) or **Equal power**, **Symmetric** or **Asymmetric** lengths, and optionally **Snap cuts to zero crossings** (needs decoded PCM for the clip edges).
5. **Audition** previews the gain curves when wired; **Apply** sets both clips’ fades as **one undo step**. Source media files are not rewritten.

Protected projects keep media encrypted; zero-crossing snap only uses already-decoded samples in memory. No plaintext temp files are written.

## Shortcuts

No dedicated global shortcut yet. Use the arrangement clip menu when the Labs feature is mounted.

## Limits

- Clips with a gap between them cannot be crossfaded here (bring them together first).
- Abutting clips get butt fades inside each clip (soft join). Overlapping clips clamp the window to the overlap.
- Fade **lengths** are stored on the clips today; equal-power vs equal-gain shape for arrangement playback is applied when the Labs feature is fully wired to the audio graph.
- Without PCM, zero-crossing snap reports that no crossing was found and leaves cut positions unchanged.
- Detection is sample-accurate only when PCM is provided — peak envelopes alone are not used to invent crossings.
