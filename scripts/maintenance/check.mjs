// npm run maint:check  ->  planning/reports/MAINT-<date>.md (read-only: changes nothing but the report + queue task files)
// Options: --no-tasks (skip queue files), --out=<dir> reports dir, --queue=<dir> task dir. Network failures are reported, never fatal.
import { spawnSync } from 'node:child_process'
import https from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseOutdated, parseAudit, groupOutdated, latestTag, parseJuceVersion, pinnedLibs, pinStatus, compareVersions, bestUpdate, taskFileText, slug, renderReport } from './lib.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : [a, true] }))
const date = new Date().toISOString().slice(0, 10)
const errors = []

export function getJson(url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'montage-mirage-maint', Accept: 'application/json' }, timeout: timeoutMs }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return resolve(getJson(res.headers.location, timeoutMs)) }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode} ${url}`)) }
      let b = ''
      res.setEncoding('utf8')
      res.on('data', (c) => (b += c))
      res.on('end', () => { try { resolve(JSON.parse(b)) } catch (e) { reject(e) } })
    })
    req.on('timeout', () => req.destroy(new Error(`timeout ${url}`)))
    req.on('error', reject)
  })
}

function npmJson(argv, label) {
  const r = spawnSync('npm', argv, { cwd: root, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024 })
  try { return JSON.parse(r.stdout || '{}') } catch (e) { errors.push(`${label}: ${String(r.stderr || e.message).split('\n')[0]}`); return null }
}

async function tags(repo) {
  const url = repo.host === 'github.com'
    ? `https://api.github.com/repos/${repo.path}/tags?per_page=100`
    : `https://gitlab.com/api/v4/projects/${encodeURIComponent(repo.path)}/repository/tags?per_page=100`
  return (await getJson(url)).map((t) => t.name)
}

async function main() {
  const outdated = parseOutdated(npmJson(['outdated', '--json'], 'npm outdated'))
  const audit = parseAudit(npmJson(['audit', '--json', '--omit=dev'], 'npm audit'))

  // Electron: installed vs latest in the same major, and latest stable overall.
  let electron = null
  const cur = outdated.find((r) => r.name === 'electron')?.current || npmJson(['ls', 'electron', '--json', '--depth=0'], 'npm ls electron')?.dependencies?.electron?.version
  if (cur) {
    electron = { current: cur }
    try {
      const vers = npmJson(['view', 'electron', 'versions', '--json'], 'npm view electron')
      if (Array.isArray(vers)) { electron.sameMajor = bestUpdate(cur, vers, 'minor') || cur; electron.latest = vers.filter((v) => !/[-+]/.test(v)).sort((a, b) => compareVersions(b, a))[0] }
    } catch (e) { errors.push(`electron: ${e.message}`) }
  }

  // Pinned native sources (FFmpeg, svt-av1, ...) and JUCE.
  const pins = []
  try {
    const versions = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'ffmpeg', 'versions.json'), 'utf8'))
    for (const p of pinnedLibs(versions)) {
      let latest = null
      if (p.repo) {
        try { latest = latestTag(await tags(p.repo), p.id === 'ffmpeg' ? /^n\d+\.\d+(\.\d+)?$/ : /^[a-z-]*v?\d+\.\d+(\.\d+)?$/i)?.version || null } catch (e) { errors.push(`${p.id}: ${e.message}`) }
      }
      pins.push({ ...p, latest, status: p.checkable ? (p.repo ? pinStatus(p.version, latest) : 'not checked (no tag source)') : 'not checked (commit/odd pin)' })
    }
  } catch (e) { errors.push(`versions.json: ${e.message}`) }
  try {
    const header = fs.readFileSync(path.join(root, 'native', 'third_party', 'JUCE', 'modules', 'juce_core', 'system', 'juce_StandardHeader.h'), 'utf8')
    const version = parseJuceVersion(header)
    let latest = null
    try { latest = latestTag(await tags({ host: 'github.com', path: 'juce-framework/JUCE' }))?.version || null } catch (e) { errors.push(`juce: ${e.message}`) }
    pins.push({ id: 'juce', version: version || 'unknown', latest, status: version ? pinStatus(version, latest) : 'unknown' })
  } catch (e) { errors.push(`juce header: ${e.message}`) }

  // Task files for everything the tool will not apply itself.
  const tasks = []
  if (!args['no-tasks']) {
    const queue = path.resolve(args.queue || path.join(root, 'planning', 'queue'))
    const write = (name, text) => {
      const f = path.join(queue, `3600mu-MAINT-${slug(name)}.md`)
      if (fs.existsSync(f)) return
      fs.mkdirSync(queue, { recursive: true })
      fs.writeFileSync(f, text)
      tasks.push(path.relative(root, f))
    }
    for (const r of groupOutdated(outdated).major) {
      write(`${r.name}-${r.latest}`, taskFileText({ id: `MAINT-${slug(r.name)}-${r.latest}`, title: `Upgrade ${r.name} (major)`, kind: 'major', from: r.current, to: r.latest, why: `Major bump: breaking API changes possible. Read the changelog, check engines/peer ranges, run the full suite.` }))
    }
    for (const p of pins) {
      if (['major', 'minor', 'patch'].includes(p.status)) {
        const heavy = p.id === 'ffmpeg' || p.id === 'juce'
        write(`${p.id}-${p.latest}`, taskFileText({
          id: `MAINT-${slug(p.id)}-${p.latest}`, title: `Upgrade ${p.id}`, kind: heavy ? 'major' : 'minor', from: p.version, to: p.latest,
          why: p.id === 'ffmpeg' ? 'Self-built GPL FFmpeg: update scripts/ffmpeg/versions.json (tag, url, sha256), rebuild, keep the corresponding-source archive and docs/legal/FFMPEG-COMPLIANCE.md and CODEC-LICENSING.md current. Never change export defaults.'
            : p.id === 'juce' ? 'Native audio engine: rebuild native, run npm run test:native and RT checks; licence terms (docs/legal) must be re-read for the new version. Owner decision if the licence changes.'
            : 'Pinned FFmpeg library: update scripts/ffmpeg/versions.json (version, url, sha256) and rebuild FFmpeg; verify sha256 from a trusted download.',
          checks: p.id === 'ffmpeg' || p.id === 'juce' ? ['npm run build:native (if JUCE)', 'npm run test:native (if JUCE)', 'npm run typecheck', 'npm test', 'npm run audit:release'] : undefined,
        }))
      }
    }
  }

  const dir = path.resolve(args.out || path.join(root, 'planning', 'reports'))
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `MAINT-${date}.md`)
  fs.writeFileSync(file, renderReport({ date, outdated, audit, electron, pins, tasks, errors }))
  console.log(`Wrote ${file} (${outdated.length} outdated, ${audit.length} advisories, ${tasks.length} task files, ${errors.length} errors)`)
}

main().catch((e) => { console.error(e); process.exit(1) })
