/** Third-party software shipped inside Montage Maker (About / Updates). Keep in step with package.json `dependencies` (test/notices.test.ts checks). */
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
  { name: 'heic-decode', use: 'Reading HEIC photos (bundles libheif)', licence: 'ISC; libheif is LGPL-3.0', source: 'https://github.com/catdad-experiments/heic-decode' },
  { name: 'ffmpeg-static', use: 'FFmpeg 6.1.1 essentials build by www.gyan.dev, the video and sound engine, run as a separate program', licence: 'GPL-3.0-or-later', source: 'https://ffmpeg.org and https://www.gyan.dev/ffmpeg/builds/ (source code for this build is available there)' },
  { name: 'JUCE', use: 'Built with JUCE 9.0.5: audio device output in the separate audio service (mm-audio-service.exe)', licence: 'JUCE 9 End User Licence Agreement (Starter tier); JUCE is provided "as is" without any warranty', source: 'https://juce.com and https://juce.com/legal/juce-9-licence/' },
  { name: 'ffprobe-static', use: 'ffprobe, reads media details as a separate program; the inspected Windows binary is FFmpeg 4.0.2 with GPL/version3 enabled', licence: 'MIT wrapper; inspected Windows ffprobe binary GPL-3.0-or-later; other platform builds require separate verification', source: 'https://github.com/joshwnj/ffprobe-static and https://ffmpeg.org/legal.html (exact binary source/build provenance review pending)' },
  { name: 'Inter', use: 'Interface font (bundled woff2 via @fontsource/inter)', licence: 'SIL Open Font License 1.1', source: 'https://github.com/rsms/inter and https://openfontlicense.org' },
  { name: 'Space Grotesk', use: 'Headings and wordmark font (bundled woff2 via @fontsource/space-grotesk)', licence: 'SIL Open Font License 1.1', source: 'https://github.com/floriankarsten/space-grotesk and https://openfontlicense.org' },
  { name: 'Share Tech Mono', use: 'Counters, timecode and meters font (bundled woff2 via @fontsource/share-tech-mono)', licence: 'SIL Open Font License 1.1', source: 'https://fonts.google.com/specimen/Share+Tech+Mono and https://openfontlicense.org' },
  { name: 'Courier Prime', use: 'Stage script font (bundled woff2 via @fontsource/courier-prime)', licence: 'SIL Open Font License 1.1', source: 'https://github.com/quoteunquoteapps/CourierPrime and https://openfontlicense.org' }
]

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
  '@fontsource/courier-prime': 'Courier Prime'
}
