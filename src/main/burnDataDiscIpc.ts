/**
 * Electron wiring for the data disc dialog (`burnDataDiscIpcCore.ts` holds the logic and documents the channels).
 * Editor window only (the IPC registry's default delivery); available in every studio. The in-app harness answers
 * the dialogs with MM_TEST_DISC_FILES (paths separated by "|"), MM_TEST_DISC_FOLDER and MM_TEST_DISC_ISO, honoured
 * only with the test hooks.
 */
import { promises as fs } from 'node:fs'
import { app, BrowserWindow, dialog } from 'electron'
import { testHooksOn } from '../shared/testHooks'
import { activeAudioProtectionDomain } from './audioIpc'
import { burnDataDisc, listDataBurners, prepareDataDiscBurn, walkDataDiscSources, writeDataDiscIso } from './burnDataDisc'
import { createDataDiscIpc, type DataDiscCaller } from './burnDataDiscIpcCore'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const testEnv = (name: string): string | undefined => (hooks() ? process.env[name] || undefined : undefined)
const winOf = (c: DataDiscCaller): BrowserWindow | undefined => (c.window as BrowserWindow | undefined) ?? undefined

export function registerBurnDataDiscIpc(handle: Handle): void {
  const handlers = createDataDiscIpc({
    pick: async (c, kind) => {
      const t = testEnv(kind === 'folder' ? 'MM_TEST_DISC_FOLDER' : 'MM_TEST_DISC_FILES')
      if (t) return t.split('|').filter(Boolean)
      const w = winOf(c)
      const opts: Electron.OpenDialogOptions = kind === 'folder'
        ? { title: 'Add a folder to the disc', properties: ['openDirectory'] }
        : { title: 'Add files to the disc', properties: ['openFile', 'multiSelections'] }
      const res = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
      return res.canceled ? [] : res.filePaths
    },
    pickIso: async (c, suggested) => {
      const t = testEnv('MM_TEST_DISC_ISO')
      if (t) return t
      const w = winOf(c)
      const opts: Electron.SaveDialogOptions = { title: 'Save the disc as an ISO image', defaultPath: suggested, filters: [{ name: 'Disc image', extensions: ['iso'] }] }
      const res = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts)
      return res.canceled || !res.filePath ? null : res.filePath
    },
    protectedActive: () => !!activeAudioProtectionDomain(),
    prepare: prepareDataDiscBurn,
    measure: async (src) => {
      const w = await walkDataDiscSources([src])
      const files = w.items.filter((i) => !i.dir)
      return { bytes: files.reduce((s, f) => s + f.bytes, 0), files: files.length, dir: !!w.items[0]?.dir, problems: w.problems }
    },
    drives: () => listDataBurners(),
    writeIso: (plan, isoPath) => writeDataDiscIso(plan, isoPath),
    burn: (src, recorderId, opts) => burnDataDisc(src, recorderId, opts),
    exists: async (p) => fs.access(p).then(() => true, () => false)
  })
  for (const [channel, fn] of Object.entries(handlers)) {
    handle(channel, (e: unknown, raw?: unknown) => {
      const wc = (e as { sender: Electron.WebContents }).sender
      return fn({ window: BrowserWindow.fromWebContents(wc) ?? undefined, send: (ch, payload) => { if (!wc.isDestroyed()) wc.send(ch, payload) } }, raw)
    })
  }
}
