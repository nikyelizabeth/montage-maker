// The packaged-layout preview checks again, against the private vendor/ffmpeg binary (mjpeg stills), so both build
// profiles are covered whichever package dist/win-unpacked holds. Without vendor/ffmpeg it falls back like the original.
process.env.MM_TEST_RESOURCES = 'vendor'
await import('./mediaTabPreviewsPackaged.test')

export {}
