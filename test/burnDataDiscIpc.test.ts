import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { BurnEvent, BurnRunOptions } from '../src/main/burnAudioCd'
import { prepareDataDiscBurn, type DataDiscPlan } from '../src/main/burnDataDisc'
import { createDataDiscIpc, DATA_DISC_BURN_EVENT, PROTECTED_DATA_DISC_REFUSAL, type DataDiscCaller, type DataDiscIpcDeps } from '../src/main/burnDataDiscIpcCore'

type Reply = Record<string, unknown>

async function fixture(): Promise<{ dir: string; a: string; folder: string }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-ddipc-'))
  const a = path.join(dir, 'a.txt')
  await writeFile(a, 'hello')
  const folder = path.join(dir, 'Clips')
  await mkdir(path.join(folder, 'Day 2'), { recursive: true })
  await writeFile(path.join(folder, 'x.bin'), Buffer.alloc(3000))
  await writeFile(path.join(folder, 'Day 2', 'y.bin'), Buffer.alloc(10))
  return { dir, a, folder }
}

function setup(over: Partial<DataDiscIpcDeps> & { picks?: string[]; iso?: string | null } = {}) {
  const state = { protected: false, burns: [] as { sources: string[]; recorderId: string; label?: string }[], isoWrites: [] as { plan: DataDiscPlan; iso: string }[] }
  const deps: DataDiscIpcDeps = {
    pick: async () => over.picks ?? [],
    pickIso: async () => (over.iso === undefined ? 'C:\\out\\new.iso' : over.iso),
    protectedActive: () => state.protected,
    prepare: prepareDataDiscBurn,
    measure: async () => ({ bytes: 5, files: 1, dir: false, problems: [] }),
    drives: async () => ({ ok: true, drives: [] }),
    writeIso: async (plan, iso) => { state.isoWrites.push({ plan, iso }); return { ok: true, events: [{ phase: 'data-image', blocks: 600, blockSize: 2048, fileSystems: 7 }] } },
    burn: async (sources, recorderId, opts: BurnRunOptions & { label?: string }) => {
      state.burns.push({ sources, recorderId, ...(opts.label !== undefined ? { label: opts.label } : {}) })
      const evs: BurnEvent[] = [{ phase: 'preparing' }, { phase: 'writing' }, { phase: 'progress', percent: 50 }, { phase: 'finishing' }, { phase: 'done' }]
      for (const e of evs) opts.onEvent?.(e)
      return { ok: true, events: evs, warnings: [] }
    },
    exists: async () => false,
    ...over
  }
  const sent: { channel: string; payload: unknown }[] = []
  const caller: DataDiscCaller = { send: (channel, payload) => sent.push({ channel, payload }) }
  return { h: createDataDiscIpc(deps), state, sent, caller }
}

test('add: dialog paths become opaque tokens; cancel; plan resolves tokens only', async () => {
  const fx = await fixture()
  try {
    const { h, caller } = setup({ picks: [fx.a, fx.folder], measure: async (p) => ({ bytes: p === fx.a ? 5 : 3010, files: p === fx.a ? 1 : 2, dir: p !== fx.a, problems: [] }) })
    const r = (await h['disc:data:add']!(caller, { kind: 'files' })) as Reply & { items: { token: string; name: string; dir: boolean; bytes: number }[] }
    assert.equal(r.ok, true)
    assert.deepEqual(r.items.map((i) => [i.name, i.dir, i.bytes]), [['a.txt', false, 5], ['Clips', true, 3010]])
    // The reply never carries a path, only names and tokens.
    assert.ok(!JSON.stringify(r).includes(fx.dir.replace(/\\/g, '\\\\')))
    assert.match(r.items[0]!.token, /^[0-9a-f-]{36}$/)
    const plan = (await h['disc:data:plan']!(caller, { tokens: r.items.map((i) => i.token), label: 'Show' })) as Reply
    assert.equal(plan.ok, true, JSON.stringify(plan))
    assert.equal(plan.totalBytes, 3015)
    assert.equal(plan.files, 3)
    assert.equal(plan.folders, 2)
    assert.equal(plan.fits, 'cd')
    assert.equal(plan.capacityBytes, 359_846 * 2048)
    assert.deepEqual(plan.fileSystems, ['ISO 9660', 'Joliet', 'UDF'])
    // Raw paths or unknown tokens are refused.
    const bad = (await h['disc:data:plan']!(caller, { tokens: [fx.a], label: 'x' })) as Reply
    assert.equal(bad.ok, false)
    assert.match(String(bad.error), /Add the files again/)
    const none = setup()
    assert.deepEqual(await none.h['disc:data:add']!(none.caller, { kind: 'folder' }), { ok: false, cancelled: true })
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('saveIso and burn are refused while a protected project is active (also after the save dialog)', async () => {
  const fx = await fixture()
  try {
    const s = setup({ picks: [fx.a] })
    const add = (await s.h['disc:data:add']!(s.caller, {})) as { items: { token: string }[] }
    const tokens = add.items.map((i) => i.token)
    s.state.protected = true
    assert.deepEqual(await s.h['disc:data:saveIso']!(s.caller, { tokens, label: 'A' }), { ok: false, error: PROTECTED_DATA_DISC_REFUSAL })
    assert.deepEqual(await s.h['disc:data:burn']!(s.caller, { tokens, label: 'A', recorderId: 'r1' }), { ok: false, error: PROTECTED_DATA_DISC_REFUSAL })
    assert.equal(s.state.burns.length, 0)
    // Became protected while the modal save dialog was open.
    let flip: () => void = () => undefined
    const late = setup({ picks: [fx.a], pickIso: async () => { flip(); return 'C:\\out\\late.iso' } })
    flip = () => { late.state.protected = true }
    const t2 = ((await late.h['disc:data:add']!(late.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    assert.deepEqual(await late.h['disc:data:saveIso']!(late.caller, { tokens: t2, label: 'A' }), { ok: false, error: PROTECTED_DATA_DISC_REFUSAL })
    assert.equal(late.state.isoWrites.length, 0)
    // Became protected after the first burn gate check and before writing starts (re-check immediately before burn).
    let burnChecks = 0
    const lateBurn = setup({
      picks: [fx.a],
      protectedActive: () => { burnChecks += 1; return burnChecks >= 2 }
    })
    const t3 = ((await lateBurn.h['disc:data:add']!(lateBurn.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    assert.deepEqual(await lateBurn.h['disc:data:burn']!(lateBurn.caller, { tokens: t3, label: 'A', recorderId: 'r1' }), { ok: false, error: PROTECTED_DATA_DISC_REFUSAL })
    assert.equal(lateBurn.state.burns.length, 0)
    assert.ok(burnChecks >= 2)
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('saveIso: never replaces a file; writes the planned image to the chosen path', async () => {
  const fx = await fixture()
  try {
    const exists = setup({ picks: [fx.a], exists: async () => true })
    const t = ((await exists.h['disc:data:add']!(exists.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    const r = (await exists.h['disc:data:saveIso']!(exists.caller, { tokens: t, label: 'A' })) as Reply
    assert.equal(r.ok, false)
    assert.match(String(r.error), /never replaced/)
    assert.equal(exists.state.isoWrites.length, 0)
    const ok = setup({ picks: [fx.a] })
    const t2 = ((await ok.h['disc:data:add']!(ok.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    const w = (await ok.h['disc:data:saveIso']!(ok.caller, { tokens: t2, label: 'My disc' })) as Reply
    assert.deepEqual(w, { ok: true, name: 'new.iso', bytes: 600 * 2048, warnings: [] })
    assert.equal(ok.state.isoWrites[0]!.iso, 'C:\\out\\new.iso')
    assert.equal(ok.state.isoWrites[0]!.plan.label, 'My disc')
    const cancel = setup({ picks: [fx.a], iso: null })
    const t3 = ((await cancel.h['disc:data:add']!(cancel.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    assert.deepEqual(await cancel.h['disc:data:saveIso']!(cancel.caller, { tokens: t3, label: 'A' }), { ok: false, cancelled: true })
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})

test('burn: progress events relayed to the sender; one burn at a time; writer required', async () => {
  const fx = await fixture()
  try {
    let release: () => void = () => undefined
    const gate = new Promise<void>((r) => { release = r })
    const s = setup({ picks: [fx.a] })
    const t = ((await s.h['disc:data:add']!(s.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    assert.deepEqual(await s.h['disc:data:burn']!(s.caller, { tokens: t, label: 'A', recorderId: '' }), { ok: false, error: 'Choose a disc writer.' })
    const r = (await s.h['disc:data:burn']!(s.caller, { tokens: t, label: 'A', recorderId: 'r1' })) as Reply
    assert.equal(r.ok, true)
    assert.deepEqual(s.sent.map((x) => x.channel), Array(5).fill(DATA_DISC_BURN_EVENT))
    assert.deepEqual(s.sent.map((x) => (x.payload as { phase: string }).phase), ['preparing', 'writing', 'progress', 'finishing', 'done'])
    assert.deepEqual(s.state.burns, [{ sources: [fx.a], recorderId: 'r1', label: 'A' }])

    let signal: AbortSignal | undefined
    const slow = setup({ picks: [fx.a], burn: async (_s, _r, opts) => { signal = opts.signal; await gate; return { ok: false, events: [], warnings: [], cancelled: !!signal?.aborted } } })
    const t2 = ((await slow.h['disc:data:add']!(slow.caller, {})) as { items: { token: string }[] }).items.map((i) => i.token)
    const first = slow.h['disc:data:burn']!(slow.caller, { tokens: t2, label: 'A', recorderId: 'r1' }) as Promise<Reply>
    assert.deepEqual(await slow.h['disc:data:burn']!(slow.caller, { tokens: t2, label: 'A', recorderId: 'r1' }), { ok: false, error: 'A disc is already being burned.' })
    await slow.h['disc:data:cancel']!(slow.caller)
    assert.equal(signal?.aborted, true)
    release()
    assert.deepEqual(await first, { ok: false, warnings: [], cancelled: true })
  } finally {
    await rm(fx.dir, { recursive: true, force: true })
  }
})
