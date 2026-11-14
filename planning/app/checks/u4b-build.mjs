// check: oneoff owner=u4b-build retire-after=never
// Builds three throwaway installers for the installed-update test (U4b):  node planning/app/checks/u4b-build.mjs [port]
//   A = 1.5.98-preview.1, B = 1.5.99-preview.1, C = 1.5.99-beta.1   (the dev build follows only x.y.z-preview.N, so the
//   "preview" suffix stands in for the plain 1.5.98/1.5.99 of the task; beta is the version the channel must not offer).
// Everything is written under %TEMP%\mm-u4b\ . The app id and product name are unique to this test ("Montage Maker U4b"),
// so the real stable install, a real dev install, their data, shortcuts and registry entries are never touched.
// Publish is a generic provider at http://127.0.0.1:<port>/ in the throwaway copies only; nothing is uploaded.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const port = Number(process.argv[2] ?? 9455)
const repo = process.cwd()
const root = path.join(tmpdir(), 'mm-u4b')
const variants = [
  ['A', '1.5.98-preview.1'],
  ['B', '1.5.99-preview.1'],
  ['C', '1.5.99-beta.1']
]
const env = { ...process.env, MM_CHANNEL: 'dev', CSC_IDENTITY_AUTO_DISCOVERY: 'false' }
delete env.GH_TOKEN
for (const k of Object.keys(env)) if (k.startsWith('CSC_LINK') || k.startsWith('CSC_KEY') || k.startsWith('WIN_CSC')) delete env[k]

const run = (cwd, args, label) => {
  console.log(`> ${label}`)
  const r = spawnSync(process.execPath, args, { cwd, env, stdio: 'inherit' })
  if (r.status !== 0) { console.error(`FAILED: ${label} (exit ${r.status})`); process.exit(1) }
}

mkdirSync(root, { recursive: true })
if (!process.argv.includes('--skip-vite')) run(repo, [path.join(repo, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js'), 'build'], 'electron-vite build')

const pkg = JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8'))
for (const [id, version] of variants) {
  const src = path.join(root, `src-${id}`)
  const dist = path.join(root, `dist-${id}`)
  rmSync(src, { recursive: true, force: true })
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(src, { recursive: true })
  cpSync(path.join(repo, 'out'), path.join(src, 'out'), { recursive: true })
  // An installed build only ever checks the GitHub release page (by design: local feeds are refused when packaged). In these
  // throwaway copies ONLY, the bundle's feed line is swapped for the local test feed so the real updater/download/install
  // path can run end to end. The repository's own out/ and sources are not modified.
  const bundle = path.join(src, 'out', 'main', 'index.js')
  const js = readFileSync(bundle, 'utf8')
  const patched = js.replace(/u\.setFeedURL\(\{\s*\.\.\.RELEASE_SOURCE,/, `u.setFeedURL({ provider: "generic", url: "http://127.0.0.1:${port}/",`)
  if (patched === js) { console.error('could not patch the feed line in the copy'); process.exit(1) }
  writeFileSync(bundle, patched)
  const p = { ...pkg, version }
  p.build = { ...pkg.build, publish: [{ provider: 'generic', url: `http://127.0.0.1:${port}/`, channel: 'preview' }] }
  p.build.win = { ...pkg.build.win, target: ['nsis'] }
  writeFileSync(path.join(src, 'package.json'), JSON.stringify(p, null, 2))
  symlinkSync(path.join(repo, 'node_modules'), path.join(src, 'node_modules'), 'junction')
  run(
    src,
    [
      path.join(repo, 'node_modules', 'electron-builder', 'cli.js'),
      '--win', 'nsis', '--publish', 'never',
      '-c.appId=com.montagemaker.app.u4b',
      '-c.productName=Montage Maker U4b',
      `-c.directories.output=${dist}`
    ],
    `electron-builder ${id} (${version})`
  )
  if (!existsSync(path.join(dist, 'preview.yml')) && id !== 'C') console.log(`note: no preview.yml in ${dist}`)
}
console.log('built under', root)
