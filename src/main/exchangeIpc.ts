/**
 * R14-exchange-ui: IPC for Save / Open exchange package (Music Studio; refused unless `musicStudio` or the test hooks are on).
 * The window never names a path: the save/open dialogs run here (the in-app harness answers them with MM_TEST_EXCHANGE_SAVE /
 * MM_TEST_EXCHANGE_OPEN, honoured only with the test hooks). Logic lives in exchangeService.ts.
 *  - `music:exchange:save` (section, refs, options) -> ExchangeSaveReply; progress as `music:exchange:progress` events.
 *  - `music:exchange:open` () -> ExchangeOpenReply (the window makes ONE undoable import from it).
 *  - `music:exchange:cancel` () cancels a running save (the part folder is removed, the stem job is cancelled).
 */
import { createHash } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { app, BrowserWindow, dialog } from 'electron'
import { FLAGS } from '../shared/startup'
import { testHooksOn } from '../shared/testHooks'
import { activeAudioProtectionDomain } from './audioIpc'
import { planExchangeStems } from './audioPlaybackIpc'
import { encryptChunked } from './chunked'
import { writeAtomic } from './atomic'
import { protectedAudioKey, protectedAudioPaths } from './protectedAudioStore'
import { openExchange, packageFolderName, saveExchange, type ExchangeServiceDeps } from './exchangeService'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const on = (): boolean => FLAGS.musicStudio || hooks()
const senderOf = (e: unknown): Electron.WebContents => (e as { sender: Electron.WebContents }).sender
const OFF = { ok: false, error: 'Exchange packages are not available yet.' }

/** Seals plain audio into the protected audio store of `domain` (content-addressed id, so a re-import converges). */
async function storeProtectedAudio(domain: string, plain: Buffer, info: { channels: number; sampleRate: number; duration: number }): Promise<string> {
  const key = protectedAudioKey(domain)
  if (!key) throw new Error('Unlock this project first.')
  const id = createHash('sha256').update(domain).update(plain).digest('hex')
  const ref = `mmaudio:${domain}:${id}`
  const p = protectedAudioPaths(ref)
  const dom = Buffer.from(domain, 'hex')
  await mkdir(path.dirname(p.file), { recursive: true })
  await writeAtomic(p.file, encryptChunked(key, dom, plain))
  await writeAtomic(p.metadata, encryptChunked(key, dom, Buffer.from(JSON.stringify(info))))
  return ref
}

function depsFor(sender: Electron.WebContents): ExchangeServiceDeps {
  const win = (): BrowserWindow => BrowserWindow.fromWebContents(sender)!
  return {
    chooseSaveTarget: async (title) => {
      if (hooks() && process.env['MM_TEST_EXCHANGE_SAVE']) return process.env['MM_TEST_EXCHANGE_SAVE']
      const res = await dialog.showSaveDialog(win(), { title: 'Save exchange package', buttonLabel: 'Save package', defaultPath: path.join(app.getPath('music'), packageFolderName(title)) })
      return res.canceled || !res.filePath ? null : res.filePath
    },
    chooseOpenFolder: async () => {
      if (hooks() && process.env['MM_TEST_EXCHANGE_OPEN']) return process.env['MM_TEST_EXCHANGE_OPEN']
      const res = await dialog.showOpenDialog(win(), { title: 'Open exchange package', buttonLabel: 'Open package', defaultPath: app.getPath('music'), properties: ['openDirectory'] })
      return res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    },
    protectionDomain: () => activeAudioProtectionDomain(),
    areaKey: (d) => protectedAudioKey(d),
    planStems: (section, refs, fmt, dest) => planExchangeStems(section, refs, fmt, dest),
    storeProtectedAudio,
    progress: (p) => { if (!sender.isDestroyed()) sender.send('music:exchange:progress', p) }
  }
}

export function registerExchangeIpc(handle: Handle): void {
  let running: AbortController | null = null
  handle('music:exchange:save', async (e, raw: unknown, refs: unknown, opts: unknown) => {
    if (!on()) return OFF
    if (running) return { ok: false, error: 'An exchange package is already being saved.' }
    const ac = new AbortController()
    running = ac
    try {
      return await saveExchange(depsFor(senderOf(e)), raw, refs, opts, ac.signal)
    } finally {
      running = null
    }
  })
  handle('music:exchange:cancel', async () => {
    running?.abort()
    return { ok: true }
  })
  handle('music:exchange:open', async (e) => {
    if (!on()) return OFF
    return openExchange(depsFor(senderOf(e)))
  })
}
