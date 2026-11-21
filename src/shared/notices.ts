/** Third-party software shipped inside Montage Maker (About / Updates). Keep in step with package.json `dependencies` (test/notices.test.ts checks). */
import { resolveBuildProfile, type BuildProfileId } from './codecBackends'

export interface Notice {
  /** npm package name, or a product name for things not installed through npm. */
  name: string
  /** Where it is used here. */
  use: string
  licence: string
  /** Where the licence text and (for copyleft code) the source can be obtained. */
  source: string
}

/** Direct dependencies only; electron-updater's own MIT-licensed helpers (js-yaml, semver, lazy-val, builder-util-runtime) are also included. */
export const NOTICES: Notice[] = [
  { name: 'Electron', use: 'Application shell (includes Chromium and Node.js)', licence: 'MIT; Chromium and Node.js carry their own open-source licences (shown by Electron in its LICENSES.chromium.html)', source: 'https://www.electronjs.org' },
  { name: 'React and React DOM', use: 'User interface', licence: 'MIT', source: 'https://react.dev' },
  { name: 'immer', use: 'Project edits and undo', licence: 'MIT', source: 'https://github.com/immerjs/immer' },
  { name: 'electron-updater', use: 'Checking for, downloading and installing updates', licence: 'MIT', source: 'https://github.com/electron-userland/electron-builder' },
  { name: 'hash-wasm', use: 'Argon2id password hashing (WebAssembly)', licence: 'MIT', source: 'https://github.com/Daninet/hash-wasm' },
  { name: 'sharp', use: 'Picture decoding, resizing and thumbnails (bundles libvips and its libraries, mainly LGPL-3.0)', licence: 'Apache-2.0', source: 'https://sharp.pixelplumbing.com' },
  { name: 'heic-decode', use: 'Reading HEIC/HEIF photos when the operating system HEIF decoder is unavailable (bundles libheif; Windows prefers WIC/Microsoft HEIF Image Extensions first)', licence: 'ISC; libheif is LGPL-3.0', source: 'https://github.com/catdad-experiments/heic-decode' },
  { name: 'ffmpeg-static', use: 'npm fallback package for development runs only; its ffmpeg.exe is not shipped in packaged builds, which run the self-built ffmpeg.exe 6.1.1-montage-mirage (GPL) instead', licence: 'GPL-3.0-or-later (development fallback binary, not shipped); see FFmpeg notice for the shipped build', source: 'https://github.com/eugeneware/ffmpeg-static' },
  { name: 'FFmpeg', use: 'Self-built ffmpeg.exe and ffprobe.exe 6.1.1-montage-mirage (same tree), run as separate programs for encode/decode/probe/export', licence: 'GPL-3.0-or-later (--enable-gpl --enable-version3)', source: 'Corresponding source archive attached to each GitHub release (see docs/legal/FFMPEG-COMPLIANCE.md); written request to the support address in About for at least three years after publication' },
  { name: 'Steinberg VST 3 SDK', use: 'Reading VST3 plug-in descriptions in the separate plug-in scanner (mm-plugin-scanner.exe). VST is a registered trademark of Steinberg Media Technologies GmbH.', licence: 'MIT License. Copyright (c) 2025, Steinberg Media Technologies GmbH. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.', source: 'https://github.com/steinbergmedia/vst3sdk (vendored with JUCE: native/third_party/JUCE/modules/juce_audio_processors_headless/format_types/VST3_SDK/LICENSE.txt)' },
  { name: 'JUCE', use: 'Built with JUCE 9.0.5: audio device output in the separate audio service (mm-audio-service.exe) and the plug-in scanner (mm-plugin-scanner.exe)', licence: 'JUCE 9 End User Licence Agreement (Starter tier); JUCE is provided "as is" without any warranty', source: 'https://juce.com and https://juce.com/legal/juce-9-licence/' },
  { name: 'CLAP', use: 'CLAP 1.2.10 plug-in API headers, compiled into the plug-in scanner (mm-plugin-scanner.exe) and plug-in host (mm-plugin-host.exe) when built with the CLAP SDK', licence: 'MIT. Copyright (c) 2021 Alexandre BIQUE. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.', source: 'https://github.com/free-audio/clap (LICENSE)' },
  { name: 'ffprobe-static', use: 'npm fallback package for development runs only; its ffprobe binaries are not shipped in packaged builds, which run ffprobe.exe from the same 6.1.1-montage-mirage tree as ffmpeg.exe', licence: 'MIT wrapper (binaries not shipped); the shipped ffprobe is GPL-3.0-or-later with the self-built FFmpeg', source: 'https://github.com/joshwnj/ffprobe-static; shipped binary source: corresponding-source archive on the GitHub release' },
  { name: 'Inter', use: 'Interface font (bundled woff2 via @fontsource/inter)', licence: 'SIL Open Font License 1.1', source: 'https://github.com/rsms/inter and https://openfontlicense.org' },
  { name: 'Space Grotesk', use: 'Headings and wordmark font (bundled woff2 via @fontsource/space-grotesk)', licence: 'SIL Open Font License 1.1', source: 'https://github.com/floriankarsten/space-grotesk and https://openfontlicense.org' },
  { name: 'Share Tech Mono', use: 'Counters, timecode and meters font (bundled woff2 via @fontsource/share-tech-mono)', licence: 'SIL Open Font License 1.1', source: 'https://fonts.google.com/specimen/Share+Tech+Mono and https://openfontlicense.org' },
  { name: 'Courier Prime', use: 'Stage script font (bundled woff2 via @fontsource/courier-prime)', licence: 'SIL Open Font License 1.1', source: 'https://github.com/quoteunquoteapps/CourierPrime and https://openfontlicense.org' },
  { name: 'KaTeX', use: 'Rendering LaTeX equations in Documents math mode', licence: 'MIT', source: 'https://katex.org and https://github.com/KaTeX/KaTeX' },
  { name: 'pdf-lib', use: 'Creating and updating PDF documents for annotate, form fill and visual signature stamps in Documents (not cryptographic signing)', licence: 'MIT', source: 'https://pdf-lib.js.org and https://github.com/Hopding/pdf-lib' }
]

/**
 * Public-safe (release) builds ship the LGPL FFmpeg (owner decision 2026-11-13 02:15): no GPL parts, no x264/x265/LAME.
 * The licence texts and NOTICE-FFmpeg.txt are installed next to ffmpeg.exe (resources/ffmpeg); About shows the LGPL text.
 */
const PUBLIC_SAFE_FFMPEG: Record<string, Notice> = {
  FFmpeg: {
    name: 'FFmpeg',
    use: 'Self-built ffmpeg.exe and ffprobe.exe 6.1.1-montage-mirage (LGPL build, same tree), run as separate programs for encode/decode/probe/export; you may replace them with your own build of the same version',
    licence: 'LGPL-3.0-or-later (built without --enable-gpl and --enable-nonfree, without x264, x265 and LAME). Full texts: LICENSE-LGPL-3.0.txt and LICENSE-GPL-3.0.txt in the ffmpeg folder of the installation, and below',
    source: 'Corresponding source archive attached to each release (NOTICE-FFmpeg.txt in the ffmpeg folder lists the configure flags); written request to the support address in About for at least three years after publication'
  },
  'ffmpeg-static': {
    name: 'ffmpeg-static',
    use: 'npm fallback package for development runs only; not shipped in this build, which runs the self-built LGPL ffmpeg.exe',
    licence: 'GPL-3.0-or-later (development fallback binary, not shipped)',
    source: 'https://github.com/eugeneware/ffmpeg-static'
  },
  'ffprobe-static': {
    name: 'ffprobe-static',
    use: 'npm fallback package for development runs only; not shipped in this build, which runs the self-built LGPL ffprobe.exe',
    licence: 'MIT wrapper (binaries not shipped)',
    source: 'https://github.com/joshwnj/ffprobe-static'
  }
}

/** The notices for this build profile (public-safe swaps the FFmpeg entries for the LGPL build). */
export const noticesFor = (profile: BuildProfileId = resolveBuildProfile()): Notice[] =>
  profile === 'public-safe' ? NOTICES.map((n) => PUBLIC_SAFE_FFMPEG[n.name] ?? n) : NOTICES

/** The packages above are matched to package.json names by this map (grouped entries list both). */
export const NOTICE_PACKAGES: Record<string, string> = {
  electron: 'Electron',
  react: 'React and React DOM',
  'react-dom': 'React and React DOM',
  immer: 'immer',
  'electron-updater': 'electron-updater',
  'hash-wasm': 'hash-wasm',
  sharp: 'sharp',
  'heic-decode': 'heic-decode',
  'ffmpeg-static': 'ffmpeg-static',
  'ffprobe-static': 'ffprobe-static',
  '@fontsource/inter': 'Inter',
  '@fontsource/space-grotesk': 'Space Grotesk',
  '@fontsource/share-tech-mono': 'Share Tech Mono',
  '@fontsource/courier-prime': 'Courier Prime',
  katex: 'KaTeX',
  'pdf-lib': 'pdf-lib'
}
