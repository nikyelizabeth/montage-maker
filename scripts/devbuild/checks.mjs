/**
 * Essential + build-specific checks for private-dev builds.
 * Owner speed 2026-11-09 23:45: reuse develop-HEAD-validated when HEAD matches; only FFmpeg + packaging re-run.
 */
import { execSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const VALIDATED_REL = 'planning/merge-b/develop-HEAD-validated'
export const BROKEN_GLOB_DIR = 'planning/merge-b'

const ESSENTIAL = [
  { id: 'typecheck', cmd: 'npm run typecheck' },
  { id: 'lint:boundaries', cmd: 'npm run lint:boundaries' },
  { id: 'npm test', cmd: 'npm test' }
]

const PROTECTED_EXTRA = [
  { id: 'protected-recovery', cmd: 'node --import ./test/ts-hooks.mjs --test test/updateDataSafety.test.ts test/restoreDrill.test.ts' }
]

export function readValidatedSha(root = process.cwd()) {
  const p = join(root, VALIDATED_REL)
  if (!existsSync(p)) return null
  const t = readFileSync(p, 'utf8').trim()
  return /^[0-9a-f]{7,40}$/i.test(t) ? t.toLowerCase() : null
}

export function headMatchesValidated(headSha, validated) {
  if (!headSha || !validated) return false
  const h = headSha.toLowerCase()
  const v = validated.toLowerCase()
  return h === v || h.startsWith(v) || v.startsWith(h)
}

export function hasBrokenMarker(root = process.cwd()) {
  const dir = join(root, BROKEN_GLOB_DIR)
  if (!existsSync(dir)) return false
  try {
    return readdirSync(dir).some((n) => n.startsWith('BROKEN-') && n.endsWith('.md'))
  } catch {
    return false
  }
}

function run(cmd, root, env) {
  console.log(`[devbuild] run: ${cmd}`)
  execSync(cmd, { cwd: root, stdio: 'inherit', env, shell: true })
}

/** FFmpeg self-build must be present and identify as montage-mirage. */
export function checkFfmpeg(root = process.cwd()) {
  const candidates = [
    join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'),
    join(root, 'artifacts', 'ffmpeg', 'bin', 'ffmpeg.exe'),
    join(root, 'vendor', 'ffmpeg', 'ffmpeg')
  ]
  const exe = candidates.find((p) => existsSync(p))
  if (!exe) {
    return { ok: false, detail: 'FFmpeg self-build missing (vendor/ffmpeg or artifacts/ffmpeg/bin)' }
  }
  const r = spawnSync(exe, ['-version'], { encoding: 'utf8' })
  const out = `${r.stdout || ''}\n${r.stderr || ''}`
  if (r.status !== 0) return { ok: false, detail: `ffmpeg -version failed (exit ${r.status})` }
  if (!/montage-mirage/i.test(out)) {
    return { ok: false, detail: "ffmpeg -version does not contain 'montage-mirage'" }
  }
  const source = join(root, 'artifacts', 'ffmpeg', 'source')
  const hasSource = existsSync(source)
  return { ok: true, detail: `ffmpeg ok at ${exe}; corresponding-source dir ${hasSource ? 'present' : 'MISSING (publish will need it)'}`, exe, hasSource }
}

export function checkNativeUpToDate(root = process.cwd()) {
  const exe = join(root, 'native', 'audio-service', 'build', 'Release', 'mm-audio-service.exe')
  if (!existsSync(exe)) {
    return { ok: false, detail: 'mm-audio-service.exe missing — run npm run build:native' }
  }
  return { ok: true, detail: 'native audio-service present' }
}

/**
 * @returns {{ reusedValidated: boolean, ran: string[], skipped: string[], ffmpeg: object, native: object }}
 */
export function runEssentialChecks(opts) {
  const root = opts.root ?? process.cwd()
  const env = opts.env ?? process.env
  const headSha = opts.headSha
  const skipEssential = opts.skipEssential === true
  const validated = readValidatedSha(root)
  const broken = hasBrokenMarker(root)
  if (broken) throw new Error('devbuild paused: BROKEN marker present under planning/merge-b')

  const match = headMatchesValidated(headSha, validated)
  const ran = []
  const skipped = []

  if (skipEssential || match) {
    for (const s of [...ESSENTIAL, ...PROTECTED_EXTRA]) skipped.push(s.id)
    console.log(
      match
        ? `[devbuild] HEAD matches develop-HEAD-validated (${validated.slice(0, 10)}); reusing essential suite`
        : '[devbuild] skipEssential set; not re-running essential suite'
    )
  } else {
    console.log('[devbuild] HEAD not validated — running essential suite')
    for (const s of ESSENTIAL) {
      run(s.cmd, root, env)
      ran.push(s.id)
    }
    for (const s of PROTECTED_EXTRA) {
      run(s.cmd, root, env)
      ran.push(s.id)
    }
    // RT isolation when binary exists
    const rt = join(root, 'native', 'audio-service', 'build', 'Release', 'mm-rt-test.exe')
    if (existsSync(rt)) {
      run('npm run test:rt', root, env)
      ran.push('test:rt')
    } else {
      skipped.push('test:rt (no binary)')
      console.log('[devbuild] rt=skipped-no-binary')
    }
  }

  const native = checkNativeUpToDate(root)
  if (!native.ok) throw new Error(native.detail)
  const ffmpeg = checkFfmpeg(root)
  if (!ffmpeg.ok) throw new Error(ffmpeg.detail)

  return { reusedValidated: match, ran, skipped, ffmpeg, native, validated }
}
