import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createUpdateChecker, type UpdaterLike } from '../src/main/updateCheck'
import { installKind, updateNoticeOnly } from '../src/shared/updates'
// @ts-expect-error plain .mjs script without types
import { checkPackagedService, expectedServiceFiles } from '../scripts/ci/check-packaged-service.mjs'
// @ts-expect-error plain .mjs build helper without types
import { configureFlagsFor } from '../scripts/ffmpeg/profiles.mjs'

test('linux ffmpeg configure flags drop Windows-only flags and keep the montage-mirage marker', () => {
  const flags: string[] = configureFlagsFor('private', 'linux')
  for (const bad of ['d3d11va', 'dxva2', 'amf', 'libvpl', 'schannel', 'mingw']) {
    assert.ok(!flags.some((f) => f.includes(bad)), `linux flags must not contain ${bad}`)
  }
  assert.ok(flags.includes('--extra-version=montage-mirage'))
  assert.ok(flags.includes('--enable-libx264'))
  assert.ok(configureFlagsFor('private', 'win').includes('--enable-d3d11va'), 'windows flags unchanged')
})

test('mac ffmpeg configure flags: VideoToolbox/AudioToolbox on, Windows and NVIDIA flags off, marker kept', () => {
  const flags: string[] = configureFlagsFor('private', 'mac')
  for (const bad of ['d3d11va', 'dxva2', 'amf', 'libvpl', 'schannel', 'mingw', 'ffnvcodec', 'nvenc', 'nvdec', 'cuvid']) {
    assert.ok(!flags.some((f) => f.includes(bad)), `mac flags must not contain ${bad}`)
  }
  assert.ok(flags.includes('--enable-videotoolbox') && flags.includes('--enable-audiotoolbox'))
  assert.ok(flags.includes('--extra-version=montage-mirage'))
  assert.ok(flags.indexOf('--enable-videotoolbox') < flags.indexOf('--extra-version=montage-mirage'))
  assert.ok(flags.includes('--enable-libx264'))
  assert.ok(!configureFlagsFor('private', 'linux').includes('--enable-videotoolbox'), 'linux unchanged')
  assert.ok(configureFlagsFor('private', 'win').includes('--enable-nvenc'), 'windows unchanged')
  const safe: string[] = configureFlagsFor('public-safe', 'mac')
  assert.ok(safe.includes('--disable-encoders') && !safe.some((f) => f.includes('x264')))
  assert.match(readFileSync('scripts/ffmpeg/mac-build.sh', 'utf8'), /profiles\.mjs" flags "\$\{PROFILE\}" mac/)
})

// PQ-5: Linux packaging config, updater install kinds, and the platform-aware packaged-service check.
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

test('linux build config: AppImage + deb x64, ids unchanged, service shipped without .exe', () => {
  assert.equal(pkg.build.appId, 'com.montagemaker.app')
  assert.equal(pkg.build.productName, 'Montage Maker')
  const targets = pkg.build.linux.target.map((t: { target: string; arch: string[] }) => `${t.target}:${t.arch.join(',')}`)
  assert.deepEqual(targets, ['AppImage:x64', 'deb:x64'])
  assert.ok(pkg.build.linux.mimeTypes.includes('application/x-montage-maker-project'))
  const linuxRes = pkg.build.linux.extraResources.map((r: { to: string }) => r.to)
  assert.deepEqual(linuxRes, ['audio-service/mm-audio-service', 'ffmpeg'])
  assert.ok(!JSON.stringify(pkg.build.linux).includes('.exe'))
  assert.ok(pkg.build.deb.fpm[0].endsWith('/usr/share/mime/packages/montage-maker-project.xml'))
  assert.match(readFileSync('build/linux/montage-maker-project.xml', 'utf8'), /\*\.montage\.json/)
})

test('windows resources stay Windows-only (a Linux build must not look for .exe or the Windows ffmpeg)', () => {
  assert.equal(pkg.build.extraResources, undefined)
  const winRes = pkg.build.win.extraResources.map((r: { to: string }) => r.to)
  assert.deepEqual(winRes, ['audio-service/mm-audio-service.exe', 'audio-service/mm-plugin-scanner.exe', 'audio-service/mm-plugin-host.exe', 'vault/mm-vault.exe', 'vault/mm-vault.exe.sha256', 'ffmpeg'])
  assert.equal(pkg.build.publish[0].repo, 'montage-maker-releases')
})

test('install kinds: Windows installs itself, AppImage self-updates, deb and unpacked only notify', () => {
  assert.equal(installKind('win32', {}), 'installer')
  assert.equal(installKind('linux', { APPIMAGE: '/home/u/MM.AppImage' }), 'appimage')
  assert.equal(installKind('linux', {}, '/opt/Montage Maker/montage-maker'), 'deb')
  assert.equal(installKind('linux', {}, '/home/u/dist/linux-unpacked/montage-maker'), 'linux-unpacked')
  assert.equal(updateNoticeOnly('installer'), false)
  assert.equal(updateNoticeOnly('appimage'), false)
  assert.equal(updateNoticeOnly('deb'), true)
  assert.equal(updateNoticeOnly('linux-unpacked'), true)
})

test('checker: a notice-only (deb) install announces the update but never downloads it', async () => {
  let downloads = 0
  const updater: UpdaterLike = {
    checkForUpdates: async () => ({ isUpdateAvailable: true, updateInfo: { version: '9.9.9', releaseDate: '2026-11-10', releaseNotes: 'n' } }),
    downloadUpdate: async () => void downloads++,
    quitAndInstall: () => undefined,
    autoInstallOnAppQuit: false,
    on: () => undefined
  } as UpdaterLike
  const c = createUpdateChecker({
    build: 'stable', version: '1.0.0', packaged: true, noticeOnly: true, updater: () => updater,
    newCancel: () => ({ cancel: () => undefined }), work: () => ({ jobsRunning: false, libraryBusy: false }),
    beforeInstall: async () => undefined, loadPrefs: async () => ({}), savePrefs: async () => undefined,
    now: () => 1_000_000, onChange: () => undefined, buildSha: null
  })
  await c.load()
  const v = await c.check()
  assert.equal(v.status.state, 'available')
  assert.equal(v.noticeOnly, true)
  assert.ok(v.releasesUrl.startsWith('https://github.com/'))
  const after = await c.download()
  assert.equal(after.status.state, 'available')
  assert.equal(downloads, 0)
})

test('packaged-service check is platform-aware', () => {
  const linuxFiles = ['audio-service/mm-audio-service', 'ffmpeg/ffmpeg', 'ffmpeg/ffprobe']
  assert.deepEqual(expectedServiceFiles('linux'), linuxFiles)
  assert.equal(expectedServiceFiles('win32').length, 3)
  assert.deepEqual(expectedServiceFiles('darwin'), linuxFiles)
  assert.throws(() => expectedServiceFiles('freebsd'))
  const fsOk = { existsSync: () => true, statSync: () => ({ size: 10, mode: 0o755 }) }
  const fsNoExec = { existsSync: () => true, statSync: () => ({ size: 10, mode: 0o644 }) }
  const fsMissing = { existsSync: () => false, statSync: () => ({ size: 0, mode: 0 }) }
  const mirage = () => 'ffmpeg version N-1-gabc montage-mirage Copyright'
  assert.deepEqual(checkPackagedService('linux', '/r', fsOk, mirage), [])
  assert.deepEqual(checkPackagedService('linux', '/r', fsNoExec, mirage), linuxFiles.map((f) => `not executable ${f}`))
  assert.deepEqual(checkPackagedService('linux', '/r', fsMissing, mirage), linuxFiles.map((f) => `missing ${f}`))
  assert.deepEqual(checkPackagedService('win32', '/r', fsNoExec), [])
})

test('packaged-service check: FFmpeg missing or not the self-build fails (stub resources)', () => {
  const present = new Set(['/r/audio-service/mm-audio-service'])
  const fsNoFfmpeg = { existsSync: (p: string) => present.has(p.replace(/\\/g, '/')), statSync: () => ({ size: 10, mode: 0o755 }) }
  assert.deepEqual(checkPackagedService('linux', '/r', fsNoFfmpeg, () => 'montage-mirage'), ['missing ffmpeg/ffmpeg', 'missing ffmpeg/ffprobe'])
  const fsAll = { existsSync: () => true, statSync: () => ({ size: 10, mode: 0o755 }) }
  const distro = () => 'ffmpeg version 4.4.2-0ubuntu0.22.04.1'
  const problems = checkPackagedService('linux', '/r', fsAll, distro)
  assert.equal(problems.length, 2)
  assert.ok(problems.every((p: string) => p.includes("lacks 'montage-mirage'")))
  assert.equal(checkPackagedService('linux', '/r', fsAll, () => '').length, 2) // cannot run = fail
})

test('macOS: unsigned build only notifies; a signed build auto-updates', () => {
  assert.equal(installKind('darwin', {}), 'mac-unsigned')
  assert.equal(installKind('darwin', {}, '', true), 'installer')
  assert.equal(updateNoticeOnly('mac-unsigned'), true)
  assert.equal(updateNoticeOnly(installKind('darwin', {}, '', true)), false)
})

test('macOS build config: dmg + zip arm64/x64, hardened runtime, entitlements, mic string, service shipped', () => {
  const mac = JSON.parse(readFileSync('package.json', 'utf8')).build.mac
  assert.deepEqual(mac.target.map((t: { target: string }) => t.target), ['dmg', 'zip'])
  for (const t of mac.target) assert.deepEqual(t.arch, ['arm64', 'x64'])
  assert.equal(mac.hardenedRuntime, true)
  assert.ok(mac.extendInfo.NSMicrophoneUsageDescription)
  assert.match(readFileSync(mac.entitlements, 'utf8'), /device\.audio-input/)
  assert.ok(mac.extraResources.some((r: { to: string }) => r.to === 'audio-service/mm-audio-service'))
  assert.ok(!('identity' in mac) && !('notarize' in mac), 'signing stays driven by secrets, not config')
})

test('release-platforms macos job: off unless MAC_CI_ENABLED, unsigned unless secrets, never publishes', () => {
  const y = readFileSync('.github/workflows/release-platforms.yml', 'utf8')
  assert.match(y, /vars\.MAC_CI_ENABLED == 'true'/)
  assert.match(y, /CSC_IDENTITY_AUTO_DISCOVERY=false/)
  assert.match(y, /latest-mac\.yml/)
})

test('release-platforms workflow: uploads only to the same release and is a dry run by default', () => {
  const y = readFileSync('.github/workflows/release-platforms.yml', 'utf8')
  assert.match(y, /workflow_dispatch:/)
  assert.ok(!/^\s*release:\s*$/m.test(y), 'the source-repo release trigger never fires for release-auto releases')
  assert.match(y, /RELEASE_REPO: nikyelizabeth\/montage-maker-releases/)
  assert.match(y, /default: false/)
  assert.match(y, /gh release upload "\$RELEASE_TAG"[^\n]*--repo "\$RELEASE_REPO"/)
  assert.ok(!/GITHUB_REPOSITORY/.test(y))
  assert.match(y, /latest-linux\.yml/)
  assert.ok(!/gh release (create|edit|delete)/.test(y))
  assert.ok(!/--draft=false|--latest|--prerelease=false|draft: false/.test(y), 'never publishes a draft')
  assert.ok(!/gh repo edit|--visibility/.test(y))
})
