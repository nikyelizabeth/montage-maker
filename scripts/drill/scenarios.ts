/**
 * Crash-drill scenarios (RH-1). Each one has:
 *   setup(dir)            builds the starting state with the real fs (parent process, never faulted);
 *   run(dir, ack)         the operation under test, run in the faulted child (calls the REAL app code);
 *   validate(dir, acks)   runs in the parent after the crash: "reopen" the data with the app's own readers and check it.
 * `acks` are what the child reported as completed before it died (so they must have survived). Validators return problems.
 */
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { runDataMigrations, type DataMigration } from '../../src/main/dataMigration'
import { writeAtomic } from '../../src/main/atomic'
import { backupLibrary, libraryFiles, readBackup, verifyBackup } from '../../src/main/library/backup'
import { readJournal, writeJournal } from '../../src/main/library/journal'
import { LibraryStore } from '../../src/main/library/store'
import { plainSink } from '../../src/main/audioRender'
import { RecordingStore } from '../../src/main/recordingStore'
import type { CrashMode } from './faultFs'

export const sha = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex')

export type Ack = (v: unknown) => void

export interface Scenario {
  name: string
  /** Operation the scenario covers (for the report). */
  covers: string
  setup(dir: string): Promise<void>
  run(dir: string, ack: Ack): Promise<void>
  validate(dir: string, acks: Record<string, unknown>[], mode: CrashMode): Promise<string[]>
}

/** Deterministic payload so any file can be re-checked without a stored copy. */
const payload = (v: number, n = 6000): string => {
  let out = ''
  for (let i = 0; out.length < n; i++) out += sha(`${v}:${i}`).slice(0, 16)
  return out
}
const lastAck = (acks: Record<string, unknown>[], k: string): number => acks.reduce((m, a) => (typeof a[k] === 'number' ? Math.max(m, a[k] as number) : m), 0)

// ---------------------------------------------------------------- project save + autosave

const doc = (v: number): string => {
  const body = payload(v)
  return JSON.stringify({ version: v, body, digest: sha(body) })
}

async function checkDoc(file: string, acked: number, label: string): Promise<string[]> {
  let j: { version: number; body: string; digest: string }
  try {
    j = JSON.parse(await readFile(file, 'utf8'))
  } catch (e) {
    return [`${label} is missing or not valid JSON after the crash: ${(e as Error).message}`]
  }
  if (sha(j.body) !== j.digest || j.body !== payload(j.version)) return [`${label} content does not match its digest (corrupt)`]
  // Allowed loss: the single write in flight (the autosave window). Nothing older than the last acknowledged save.
  if (j.version < acked) return [`${label} is at version ${j.version} but version ${acked} had been acknowledged as saved`]
  if (j.version > acked + 1) return [`${label} is at version ${j.version}, ahead of anything written`]
  return []
}

const projectSave: Scenario = {
  name: 'project-save',
  covers: 'project file save and autosave (writeAtomic: temp file, fsync, rename)',
  async setup(dir) {
    await writeFile(path.join(dir, 'project.mmproj'), doc(0))
    await writeFile(path.join(dir, 'autosave.json'), doc(0))
  },
  async run(dir, ack) {
    for (let v = 1; v <= 4; v++) {
      await writeAtomic(path.join(dir, 'autosave.json'), doc(v))
      ack({ autosave: v })
      await writeAtomic(path.join(dir, 'project.mmproj'), doc(v))
      ack({ project: v })
    }
  },
  async validate(dir, acks) {
    return [...(await checkDoc(path.join(dir, 'project.mmproj'), lastAck(acks, 'project'), 'project file')), ...(await checkDoc(path.join(dir, 'autosave.json'), lastAck(acks, 'autosave'), 'autosave'))]
  }
}

// ---------------------------------------------------------------- import journal

const JKEY = Buffer.alloc(32, 7)
const JDOMAIN = 'cd'.repeat(16)
const journalOf = (v: number): { pending: { object: string; source: string; folderId: null }[]; interrupted: never[] } => ({
  pending: Array.from({ length: v }, (_, i) => ({ object: `obj-${i}`, source: `C:\\media\\clip-${i}.mp4`, folderId: null })),
  interrupted: []
})

const journal: Scenario = {
  name: 'journal',
  covers: 'import journal writes (encrypted, writeAtomic)',
  async setup(dir) {
    await writeJournal(dir, JDOMAIN, JKEY, journalOf(1))
  },
  async run(dir, ack) {
    for (let v = 2; v <= 5; v++) {
      await writeJournal(dir, JDOMAIN, JKEY, journalOf(v))
      ack({ journal: v })
    }
  },
  async validate(dir, acks) {
    const acked = Math.max(1, lastAck(acks, 'journal'))
    // readJournal answers "empty" for a damaged file, and every version here has at least one entry, so empty means damaged.
    const j = await readJournal(dir, JDOMAIN, JKEY)
    const n = j.pending.length
    if (n === 0) return ['journal is unreadable or empty after the crash']
    if (n < acked || n > acked + 1) return [`journal holds ${n} entries; expected ${acked} or ${acked + 1}`]
    if (JSON.stringify(j) !== JSON.stringify(journalOf(n))) return ['journal contents differ from the version written']
    return []
  }
}

// ---------------------------------------------------------------- recording finalisation

const FRAMES = 1024
const BLOCKS = 6
const sample = (frame: number): number => Math.fround(Math.sin(frame * 0.01) * 0.5)
const block = (b: number): Float32Array => Float32Array.from({ length: FRAMES }, (_, i) => sample(b * FRAMES + i))

const recording: Scenario = {
  name: 'recording',
  covers: 'recording write, fsync per block, and finalisation (take.json)',
  async setup(dir) {
    await mkdir(dir, { recursive: true })
  },
  async run(dir, ack) {
    const store = new RecordingStore(dir, () => ({ protected: false }))
    const w = await store.begin({ sampleRate: 48000, channels: [1], startPosition: 0 })
    ack({ begun: 1 })
    for (let b = 0; b < BLOCKS; b++) {
      await w.write(0, b * FRAMES, block(b))
      ack({ frames: (b + 1) * FRAMES })
    }
    await w.finish()
    ack({ finished: 1 })
  },
  async validate(dir, acks) {
    const acked = lastAck(acks, 'frames')
    const ids = (await readdir(dir)).filter((n) => /^[0-9a-f]{32}$/.test(n))
    if (ids.length === 0) return acked === 0 ? [] : ['the take folder vanished after frames were acknowledged']
    const store = new RecordingStore(dir, () => ({ protected: false }))
    const problems: string[] = []
    const id = ids[0]!
    // Killed inside begin(): no audio was ever accepted, so nothing is owed. The leftover empty take (header-less or file-less) may
    // show in the recovery list as damaged; it must only never crash the scan. (Reported as a finding in docs/RECOVERY-DRILLS.md.)
    if (!acks.some((a) => a['begun'])) {
      await store.scan().catch((e: Error) => problems.push(`scan threw on an unfinished begin: ${e.message}`))
      return problems
    }
    const scan = (await store.scan()).find((t) => t.id === id)
    if (scan && scan.journal && scan.problems.length) problems.push(`recovery scan reports: ${scan.problems.join('; ')}`)
    const t = await store.readTrack(id, 0).catch((e: Error) => {
      problems.push(`readTrack threw: ${e.message}`)
      return null
    })
    if (!t) {
      if (acked > 0) problems.push('acknowledged audio is not readable')
      return problems
    }
    if (t.samples.length < acked) problems.push(`only ${t.samples.length} of ${acked} acknowledged frames are recoverable`)
    for (let i = 0; i < t.samples.length; i++) if (t.samples[i] !== sample(i)) return [...problems, `recovered sample ${i} is wrong (corrupt audio)`]
    if (acks.some((a) => a['finished'])) {
      const j = JSON.parse(await readFile(path.join(dir, id, 'take.json'), 'utf8')) as { state: string; frames?: number[] }
      if (j.state !== 'stopped' || j.frames?.[0] !== BLOCKS * FRAMES) problems.push('finished take is not recorded as stopped with all frames')
    }
    return problems
  }
}

// ---------------------------------------------------------------- render output

const RCHUNK = 40_000
const RCHUNKS = 8
const rbytes = (c: number): Buffer => Buffer.from(Array.from({ length: RCHUNK }, (_, i) => (c * 31 + i * 7) & 255))
const renderHash = (): string => sha(Buffer.concat(Array.from({ length: RCHUNKS }, (_, c) => rbytes(c))))

const render: Scenario = {
  name: 'render-output',
  covers: 'render output finalisation (.part file, fsync, atomic rename onto the final name)',
  async setup(dir) {
    await mkdir(dir, { recursive: true })
  },
  async run(dir, ack) {
    const sink = await plainSink(path.join(dir, 'out.wav'))
    for (let c = 0; c < RCHUNKS; c++) await sink.write(rbytes(c))
    await sink.commit()
    ack({ committed: 1 })
  },
  async validate(dir, acks) {
    const out = path.join(dir, 'out.wav')
    if (!existsSync(out)) return acks.some((a) => a['committed']) ? ['output missing after commit was acknowledged'] : []
    const got = sha(await readFile(out))
    // Under the final name there must be the complete render or nothing: a short file is the bug.
    return got === renderHash() ? [] : [`output under its final name is incomplete or corrupt (${(await stat(out)).size} bytes)`]
  }
}

// ---------------------------------------------------------------- library creation + backup

const AREA_FILES = 4
async function makeLibrary(root: string): Promise<Record<string, string>> {
  await LibraryStore.create(root, 'plain')
  await mkdir(path.join(root, 'objects', 'aa'), { recursive: true })
  const hashes: Record<string, string> = {}
  for (let i = 0; i < AREA_FILES; i++) {
    const b = Buffer.from(payload(i, 30_000))
    await writeFile(path.join(root, 'objects', 'aa', `o${i}.mp4`), b)
    hashes[`objects/aa/o${i}.mp4`] = sha(b)
  }
  return hashes
}

const libraryBackup: Scenario = {
  name: 'library-backup',
  covers: 'library backup (copy to .partial, hash check, manifest, rename)',
  async setup(dir) {
    await mkdir(dir, { recursive: true })
    const hashes = await makeLibrary(path.join(dir, 'lib'))
    await mkdir(path.join(dir, 'out'), { recursive: true })
    await writeFile(path.join(dir, 'hashes.json'), JSON.stringify(hashes))
  },
  async run(dir, ack) {
    await backupLibrary(path.join(dir, 'lib'), path.join(dir, 'out'), undefined, () => {})
    ack({ done: 1 })
  },
  async validate(dir, acks, mode) {
    const problems: string[] = []
    const hashes = JSON.parse(await readFile(path.join(dir, 'hashes.json'), 'utf8')) as Record<string, string>
    for (const [rel, h] of Object.entries(hashes)) if (sha(await readFile(path.join(dir, 'lib', rel))) !== h) problems.push(`source ${rel} changed by the backup`)
    if (!(await libraryFiles(path.join(dir, 'lib')).then(() => true, () => false))) problems.push('source library is no longer a library')
    const complete = (await readdir(path.join(dir, 'out'))).filter((n) => !n.endsWith('.partial'))
    for (const name of complete) {
      const d = path.join(dir, 'out', name)
      try {
        await readBackup(d)
        const v = await verifyBackup(d, undefined, () => {})
        // After a plain kill every byte reached the OS, so a backup that looks complete must verify. After power loss the
        // copies are not fsynced, so damage is acceptable ONLY if verify finds it (it must never pass silently).
        if (v.problems.length && mode === 'kill') problems.push(`a completed-looking backup does not verify: ${v.problems[0]}`)
      } catch (e) {
        problems.push(`a completed-looking backup cannot be read: ${(e as Error).message}`)
      }
    }
    if (acks.some((a) => a['done']) && complete.length !== 1) problems.push(`backup acknowledged but ${complete.length} complete backups exist`)
    return problems
  }
}

const libraryCreate: Scenario = {
  name: 'library-create',
  covers: 'library manifest + index first write and rewrite (LibraryStore)',
  async setup(dir) {
    await mkdir(dir, { recursive: true })
  },
  async run(dir, ack) {
    const s = await LibraryStore.create(path.join(dir, 'lib'), 'plain')
    ack({ created: 1 })
    await s.saveManifest()
    await s.saveIndex(null)
    ack({ resaved: 1 })
  },
  async validate(dir, acks) {
    const root = path.join(dir, 'lib')
    if (!LibraryStore.exists(root)) return acks.some((a) => a['created']) ? ['library vanished after creation was acknowledged'] : []
    try {
      await LibraryStore.open(root)
      return []
    } catch (e) {
      return [`library does not reopen: ${(e as Error).message}`]
    }
  }
}

// ---------------------------------------------------------------- data migration

const migDoc = (v: 1 | 2, n: number): string => JSON.stringify({ schema: v, items: Array.from({ length: n }, (_, i) => `item-${i}`) })
const FILES = ['settings.json', 'projects.json']
const ITEMS = [40, 80]
/** Test migration: rewrites two files from schema 1 to 2 keeping every item. Idempotent, as migrations must be. */
const migration: DataMigration = {
  id: 'drill-1-to-2',
  from: 1,
  incompatible: true,
  files: FILES,
  async run(dir) {
    for (const [i, f] of FILES.entries()) {
      const j = JSON.parse(await readFile(path.join(dir, f), 'utf8')) as { items: string[] }
      await writeAtomic(path.join(dir, f), JSON.stringify({ schema: 2, items: j.items }))
      void i
    }
  },
  async verify(dir) {
    for (const [i, f] of FILES.entries()) {
      const j = JSON.parse(await readFile(path.join(dir, f), 'utf8')) as { schema: number; items: string[] }
      if (j.schema !== 2 || j.items.length !== ITEMS[i]) return `${f} is wrong after migration`
    }
    return null
  }
}

const dataMigration: Scenario = {
  name: 'data-migration',
  covers: 'data-folder migration with pre-migration backup, then relaunch (runDataMigrations)',
  async setup(dir) {
    await mkdir(dir, { recursive: true })
    for (const [i, f] of FILES.entries()) await writeFile(path.join(dir, f), migDoc(1, ITEMS[i]!))
  },
  async run(dir, ack) {
    const r = await runDataMigrations({ dir, migrations: [migration], current: 2 })
    ack({ migrated: r.status === 'migrated' ? 1 : 0 })
  },
  async validate(dir, acks) {
    const problems: string[] = []
    const items = async (f: string): Promise<{ schema: number; n: number } | null> => {
      try {
        const j = JSON.parse(await readFile(path.join(dir, f), 'utf8')) as { schema: number; items: string[] }
        return { schema: j.schema, n: j.items.length }
      } catch {
        return null
      }
    }
    // State at the instant of the crash: every file whole, and the version number never ahead of the data.
    const version = existsSync(path.join(dir, 'data-version.json')) ? (JSON.parse(await readFile(path.join(dir, 'data-version.json'), 'utf8')) as { version: number }).version : 1
    for (const [i, f] of FILES.entries()) {
      const s = await items(f)
      if (!s || s.n !== ITEMS[i]) problems.push(`${f} lost data or is unreadable after the crash`)
      else if (version >= 2 && s.schema !== 2) problems.push(`data version says 2 but ${f} is still schema 1`)
    }
    // Any backup folder that has a manifest must be complete and match its hashes.
    for (const name of (await readdir(dir)).filter((n) => n.startsWith('update-backup-'))) {
      const mf = path.join(dir, name, 'manifest.json')
      if (!existsSync(mf)) continue
      const m = JSON.parse(await readFile(mf, 'utf8')) as { files: { name: string; existed: boolean; sha256?: string }[] }
      for (const f of m.files) if (f.existed && sha(await readFile(path.join(dir, name, f.name)).catch(() => Buffer.alloc(0))) !== f.sha256) problems.push(`backup ${name} has a manifest but ${f.name} does not match it`)
    }
    // Relaunch: the next start must finish the migration (or find it finished) without losing anything.
    const r = await runDataMigrations({ dir, migrations: [migration], current: 2 })
    if (r.status !== 'migrated' && r.status !== 'current') problems.push(`relaunch migration ended as ${r.status}${r.status === 'failed' ? `: ${r.error}` : ''}`)
    for (const [i, f] of FILES.entries()) {
      const s = await items(f)
      if (!s || s.schema !== 2 || s.n !== ITEMS[i]) problems.push(`${f} is not whole and migrated after relaunch`)
    }
    if (acks.some((a) => a['migrated']) && version < 2) problems.push('migration acknowledged but data version not advanced')
    return problems
  }
}

export const SCENARIOS: Scenario[] = [projectSave, journal, recording, render, libraryBackup, libraryCreate, dataMigration]
