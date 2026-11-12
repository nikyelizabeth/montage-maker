/**
 * Pure FFmpeg/ffprobe resolver: first existing candidate wins. The npm static fallback is dev-only: a packaged
 * app (fallback path lives inside app.asar) does not ship those binaries, so a missing bundled tool is an error.
 */
export function chooseTool(
  kind: string,
  candidates: string[],
  exists: (p: string) => boolean,
  fallback: string
): string {
  for (const c of candidates) {
    if (exists(c)) return c
  }
  if (fallback.includes('app.asar')) {
    throw new Error(`Bundled ${kind} is missing (resources/ffmpeg). Reinstall Montage Maker.`)
  }
  return fallback
}
