import { readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { removeProfile } from './profile'
import { destroyVault } from './security'
import { readWipeIndex, removeAppData } from './storage'
import type { WipeScope } from '../shared/types'

/** Deletes data for the chosen scope. The vault goes first so encrypted files become unreadable even if a later step fails. */
export async function wipe(scope: WipeScope): Promise<void> {
  const index = await readWipeIndex()
  await destroyVault()

  const remove = async (file: string): Promise<void> => {
    await rm(file, { force: true }).catch(() => {})
  }

  await removeAppData()
  await removeProfile()
  for (const p of index.projects) await remove(p)

  if (scope === 'appDataAndOutputs' || scope === 'everything') {
    for (const o of index.outputs) await remove(o)
    if (index.outputDir) {
      const entries = await readdir(index.outputDir).catch(() => [] as string[])
      for (const name of entries) {
        if (/^Montage_.*\.mp4$/i.test(name)) await remove(path.join(index.outputDir, name))
      }
    }
  }

  if (scope === 'everything') {
    for (const m of index.media) await remove(m)
  }
}
