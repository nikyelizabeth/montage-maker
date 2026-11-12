/**
 * DAW-D15b cp2: IPC for MIDI file import and export (editor window only, default delivery; refused unless `musicStudio` or the
 * test hooks are on). The window never names a path: the open/save dialog runs here (the in-app harness answers it with
 * MM_TEST_OPEN_MIDI / MM_TEST_SAVE_MIDI, honoured only with the test hooks).
 *  - `music:midi:import` (): returns `{ ok, imp, name }`; the renderer maps it with `planSmfImport` into ONE undoable "Import MIDI" op.
 *  - `music:midi:export` (section): validates the section again, converts MIDI clips + tempo map, saves. Refused for protected projects.
 */
import { app, BrowserWindow, dialog } from 'electron'
import { FLAGS } from '../shared/startup'
import { testHooksOn } from '../shared/testHooks'
import { readMusic } from '../shared/music/model'
import { projectToSmf } from '../shared/music/smfProject'
import { activeAudioProtectionDomain } from './audioIpc'
import { MIDI_FILE_FILTER, PROTECTED_MIDI_EXPORT_REFUSAL, readSmfFile, writeSmfFile } from './midiFileIo'

type Handle = (channel: string, fn: (e: unknown, ...args: any[]) => unknown) => void // eslint-disable-line @typescript-eslint/no-explicit-any
const hooks = (): boolean => testHooksOn(process.env, app.isPackaged)
const on = (): boolean => FLAGS.musicStudio || hooks()
const win = (e: unknown): BrowserWindow | undefined => BrowserWindow.fromWebContents((e as { sender: Electron.WebContents }).sender) ?? undefined

export function registerMidiFileIpc(handle: Handle): void {
  handle('music:midi:import', async (e) => {
    if (!on()) return { ok: false, error: 'MIDI files are not available yet.' }
    let file: string | null
    if (hooks() && process.env['MM_TEST_OPEN_MIDI']) file = process.env['MM_TEST_OPEN_MIDI']
    else {
      const w = win(e)
      const res = await dialog.showOpenDialog(w!, { title: 'Import MIDI', properties: ['openFile'], filters: [{ name: MIDI_FILE_FILTER.name, extensions: [...MIDI_FILE_FILTER.extensions] }] })
      file = res.canceled || !res.filePaths[0] ? null : res.filePaths[0]
    }
    if (!file) return { ok: false, cancelled: true }
    return readSmfFile(file)
  })
  handle('music:midi:export', async (e, raw: unknown) => {
    if (!on()) return { ok: false, error: 'MIDI files are not available yet.' }
    const protectedActive = !!activeAudioProtectionDomain()
    if (protectedActive) return { ok: false, error: PROTECTED_MIDI_EXPORT_REFUSAL }
    const m = readMusic(raw)
    if (m.status !== 'ok') return { ok: false, error: 'This project has no editable music section.' }
    const { data, warnings } = projectToSmf(m.section)
    if (data.tracks.length === 0) return { ok: false, error: warnings[0] ?? 'There is nothing to export.' }
    let file: string | null
    if (hooks() && process.env['MM_TEST_SAVE_MIDI']) file = process.env['MM_TEST_SAVE_MIDI']
    else {
      const res = await dialog.showSaveDialog(win(e)!, { title: 'Export MIDI', defaultPath: 'Montage.mid', filters: [{ name: MIDI_FILE_FILTER.name, extensions: [...MIDI_FILE_FILTER.extensions] }] })
      file = res.canceled || !res.filePath ? null : res.filePath
    }
    if (!file) return { ok: false, cancelled: true }
    // Re-check after the (modal, possibly long) save dialog: a protected project may have become active meanwhile.
    const r = await writeSmfFile(file, data, { protectedActive: !!activeAudioProtectionDomain() })
    return r.ok ? { ...r, warnings: [...warnings, ...r.warnings] } : r
  })
}
