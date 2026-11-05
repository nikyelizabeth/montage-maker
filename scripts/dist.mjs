// Builds and packages for Windows: `node scripts/dist.mjs stable` or `node scripts/dist.mjs dev`.
// A development package is "Montage Maker Dev" with its own app id, so its installer never replaces the
// stable installation (and the build's channel gives it its own data, work and output folders).
// Update channels (src/shared/updates.ts): stable builds follow ordinary releases (`latest.yml`); development builds
// follow only prereleases whose version is `x.y.z-preview.N` and ignore every other release.
// The build writes `latest.yml` (stable) or `preview.yml` (dev) next to the installer, and `app-update.yml` into the app.
// Nothing is uploaded unless a GH_TOKEN is set in the environment of the person releasing (then `--publish always`
// would be their explicit choice: pass `--upload`). Without the flag nothing is ever uploaded. See docs/RELEASING.md.
// A token is never read from, or written to, any file in the repository.
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'

const channel = process.argv[2] === 'stable' ? 'stable' : 'dev'
const upload = process.argv.includes('--upload')
if (upload && !process.env.GH_TOKEN) {
  console.error('--upload needs GH_TOKEN set in your environment. Nothing was built or uploaded. See docs/RELEASING.md.')
  process.exit(1)
}
// Code signing is prepared but OFF until a certificate exists (docs/UPDATES-DATA-AND-SECURITY.md, "Code signing").
// `--sign` needs CSC_LINK (the certificate file or base64) and CSC_KEY_PASSWORD in the environment, plus MM_PUBLISHER_NAME
// (the certificate's subject name, which electron-updater then requires on every downloaded update). Without `--sign`
// any CSC_* values in the environment are removed, so a build is never signed by accident or with the wrong identity.
const sign = process.argv.includes('--sign')
if (sign && (!process.env.CSC_LINK || !process.env.CSC_KEY_PASSWORD || !process.env.MM_PUBLISHER_NAME)) {
  console.error('--sign needs CSC_LINK, CSC_KEY_PASSWORD and MM_PUBLISHER_NAME set in your environment. Nothing was built. See docs/UPDATES-DATA-AND-SECURITY.md.')
  process.exit(1)
}
const env = { ...process.env, MM_CHANNEL: channel }
if (!upload) delete env.GH_TOKEN // the build itself never sees a token it wasn't asked to use
if (!sign) {
  for (const k of Object.keys(env)) if (k.startsWith('CSC_') || k === 'WIN_CSC_LINK' || k === 'WIN_CSC_KEY_PASSWORD') delete env[k]
  env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'
}
const run = (cmd) => execSync(cmd, { stdio: 'inherit', env })

// Native audio service (package.json build.extraResources ships it to resources/audio-service/). If the native build
// fails or no toolchain exists, the package is still made: the app starts without the service and hides music features.
try {
  run('node scripts/build-native.mjs')
} catch {
  console.warn('WARNING: native audio service build failed; packaging without it (music features will be unavailable).')
}
if (!existsSync('native/audio-service/build/Release/mm-audio-service.exe')) {
  console.warn('WARNING: mm-audio-service.exe is missing; this package will NOT contain the audio service (music features unavailable).')
}
run('npx electron-vite build')
const identity =
  channel === 'dev'
    ? ' -c.appId=com.montagemaker.app.dev "-c.productName=Montage Maker Dev" -c.directories.output=dist-dev -c.publish.provider=github -c.publish.owner=nikyelizabeth -c.publish.repo=montage-maker-releases -c.publish.channel=preview -c.publish.releaseType=prerelease'
    : ''
const signing = sign ? ` "-c.win.signtoolOptions.publisherName=${process.env.MM_PUBLISHER_NAME.replace(/"/g, '')}"` : ''
const outDir = channel === 'dev' ? 'dist-dev' : 'dist'
// A packaged token fails the build. Checked on what gets bundled (out/, package.json) and on the unpacked app; with
// --upload the app is packaged and checked first without publishing, and only then built again to publish.
run('node scripts/check-no-tokens.mjs out package.json')
run(`npx electron-builder --win --publish never${identity}${signing}`)
run(`node scripts/check-no-tokens.mjs ${outDir}/win-unpacked`)
if (upload) run(`npx electron-builder --win --publish always${identity}${signing}`)
