// Builds and packages for Windows:
//   `node scripts/dist.mjs stable` — milestone / stable private identity
//   `node scripts/dist.mjs dev` — separate "Montage Maker Dev" identity (own app id + data)
//   `node scripts/dist.mjs private-dev --version=1.6.9-dev.N+sha` — SAME appId/productName/user-data as
//     stable, version overridden to a private-dev prerelease (PROC-dev-build-channel).
// Update channels (src/shared/updates.ts): stable / private-dev builds follow `latest` or the
// Development feed preference; the separate Dev identity follows `preview` (x.y.z-preview.N).
// The build writes `latest.yml` (stable/private-dev) or `preview.yml` (dev) next to the installer.
// Nothing is uploaded unless a GH_TOKEN is set and `--upload` is passed. See docs/RELEASING.md /
// docs/DEV-BUILDS.md. A token is never read from, or written to, any file in the repository.
import { execSync } from 'node:child_process'
import { existsSync, writeFileSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildConfigFor, distProfile, ffmpegDirFor, FORBIDDEN_PUBLIC_SAFE_PATHS, leakedAsarBinaries } from './ffmpeg/dist-profile.mjs'

const modeArg = process.argv[2]
const mode = modeArg === 'stable' ? 'stable' : modeArg === 'private-dev' ? 'private-dev' : 'dev'
const upload = process.argv.includes('--upload')
const versionArg = process.argv.find((a) => a.startsWith('--version='))
const privateDevVersion = versionArg ? versionArg.slice('--version='.length) : process.env.MM_DEVBUILD_VERSION

if (mode === 'private-dev' && (!privateDevVersion || !/^\d+\.\d+\.\d+-dev\.\d+/.test(privateDevVersion))) {
  console.error('private-dev needs --version=<milestone>-dev.<N>[+sha] (semver prerelease). Nothing was built.')
  process.exit(1)
}

if (upload && !process.env.GH_TOKEN) {
  console.error('--upload needs GH_TOKEN set in your environment. Nothing was built or uploaded. See docs/RELEASING.md.')
  process.exit(1)
}
// Code signing is prepared but OFF until a certificate exists (docs/UPDATES-DATA-AND-SECURITY.md, "Code signing").
const sign = process.argv.includes('--sign')
if (sign && (!process.env.CSC_LINK || !process.env.CSC_KEY_PASSWORD || !process.env.MM_PUBLISHER_NAME)) {
  console.error('--sign needs CSC_LINK, CSC_KEY_PASSWORD and MM_PUBLISHER_NAME set in your environment. Nothing was built. See docs/UPDATES-DATA-AND-SECURITY.md.')
  process.exit(1)
}

// Private-dev shares stable identity (appId/productName/user data) so MM_CHANNEL=stable.
const channel = mode === 'dev' ? 'dev' : 'stable'
const env = { ...process.env, MM_CHANNEL: channel }
// `--profile=public-safe` = MM_BUILD_PROFILE=public-safe for this build (electron-vite bakes it; see below).
const profileArg = process.argv.find((a) => a.startsWith('--profile='))
if (profileArg) {
  const p = profileArg.slice('--profile='.length)
  if (p !== 'public-safe' && p !== 'private') {
    console.error(`unknown ${profileArg} (use public-safe or private). Nothing was built.`)
    process.exit(1)
  }
  env.MM_BUILD_PROFILE = p
}
if (mode === 'private-dev') {
  env.MM_DEVBUILD_VERSION = privateDevVersion
  if (process.env.MM_DEVBUILD_SHA) env.MM_DEVBUILD_SHA = process.env.MM_DEVBUILD_SHA
}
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
// Key vault process (resources/vault/mm-vault.exe). Ships dark: the app only starts it when MM_KEY_VAULT=1.
try {
  run('node scripts/build-vault.mjs')
} catch {
  console.warn('WARNING: mm-vault build failed; packaging without it (the key vault stays unavailable; JS crypto is used).')
}
if (!existsSync('native/vault/build/Release/mm-vault.exe')) {
  console.warn('WARNING: mm-vault.exe is missing; this package will NOT contain the key vault.')
}
run('npx electron-vite build')

// Embed build info for About (private-dev); milestone builds may omit sha.
if (mode === 'private-dev') {
  const infoDir = join('out')
  mkdirSync(infoDir, { recursive: true })
  writeFileSync(
    join(infoDir, 'build-info.json'),
    JSON.stringify(
      {
        channel: 'private-dev',
        version: privateDevVersion,
        sha: process.env.MM_DEVBUILD_SHA || null,
        builtAt: new Date().toISOString()
      },
      null,
      2
    ) + '\n'
  )
}

const identity =
  mode === 'dev'
    ? ' -c.appId=com.montagemaker.app.dev "-c.productName=Montage Maker Dev" -c.directories.output=dist-dev -c.publish.provider=github -c.publish.owner=nikyelizabeth -c.publish.repo=montage-maker-releases -c.publish.channel=preview -c.publish.releaseType=prerelease'
    : mode === 'private-dev'
      ? ` -c.extraMetadata.version=${JSON.stringify(privateDevVersion)} -c.publish.provider=github -c.publish.owner=nikyelizabeth -c.publish.repo=montage-maker-releases -c.publish.channel=latest -c.publish.releaseType=prerelease`
      : ''
const signing = sign ? ` "-c.win.signtoolOptions.publisherName=${process.env.MM_PUBLISHER_NAME.replace(/"/g, '')}"` : ''
const outDir = mode === 'dev' ? 'dist-dev' : 'dist'
// A packaged token fails the build. Checked on what gets bundled (out/, package.json) and on the unpacked app; with
// --upload the app is packaged and checked first without publishing, and only then built again to publish.
run('node scripts/check-no-tokens.mjs out package.json')
// Distribution profile (ARCH-codec-backends-packaging-and-wiring, docs/legal/DISTRIBUTION-PROFILES.md). private:
// package.json "build" unchanged. public-safe: ships vendor/ffmpeg-public-safe (must exist and pass the encoder audit),
// leaves out the ffmpeg-static/ffprobe-static binaries, and the profile is baked into the bundle (electron.vite.config
// define __MM_BUILD_PROFILE__) so the packaged app needs no env var. Packaging stops on any failure.
const profile = distProfile(env)
let configArg = ''
if (profile === 'public-safe') {
  const dir = ffmpegDirFor(profile)
  if (!existsSync(join(dir, 'ffmpeg.exe')) || !existsSync(join(dir, 'ffprobe.exe'))) {
    console.error(`public-safe: ${dir}\\ffmpeg.exe and ffprobe.exe are missing. Build them with npm run build:ffmpeg -- --profile public-safe. Nothing was packaged.`)
    process.exit(1)
  }
  run(`node scripts/ffmpeg/audit.mjs --profile public-safe --os win ${dir}`)
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const cfgFile = join(mkdtempSync(join(tmpdir(), 'mm-eb-')), 'electron-builder.public-safe.json')
  writeFileSync(cfgFile, JSON.stringify(buildConfigFor(pkg.build, profile), null, 2))
  configArg = ` --config ${JSON.stringify(cfgFile)}`
}
run(`npx electron-builder --win --publish never${configArg}${identity}${signing}`)
run(`node scripts/check-no-tokens.mjs ${outDir}/win-unpacked`)
if (profile === 'public-safe') {
  // What really shipped: the packaged FFmpeg passes the audit and no npm static FFmpeg binary is inside.
  const resources = join(outDir, 'win-unpacked', 'resources')
  run(`node scripts/ffmpeg/audit.mjs --profile public-safe --os win ${join(resources, 'ffmpeg')}`)
  const leaked = FORBIDDEN_PUBLIC_SAFE_PATHS.filter((p) => existsSync(join(resources, p)))
  // Packed (not unpacked) binaries are distributed too: list app.asar itself. No asar reader = refuse (fail closed).
  try {
    const { listPackage } = await import('@electron/asar')
    leaked.push(...leakedAsarBinaries(listPackage(join(resources, 'app.asar'), {})).map((p) => `app.asar${p}`))
  } catch (err) {
    console.error(`public-safe: could not list app.asar (${err.message}); refusing.`)
    process.exit(1)
  }
  if (leaked.length) {
    console.error(`public-safe: the package still contains ${leaked.join(', ')}. Not published.`)
    process.exit(1)
  }
}
if (upload) run(`npx electron-builder --win --publish always${configArg}${identity}${signing}`)
