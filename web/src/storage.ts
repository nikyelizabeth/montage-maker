// Mirage Web media store: files live in the origin-private file system (OPFS) or a
// user-picked directory, sealed with MMENC2. Nothing here touches the network.
// The directory handle is a structural subset so tests can inject an in-memory fake.
import { decryptChunked, encryptChunked } from './mmenc2'

export interface WritableLike {
  write(data: Uint8Array): Promise<void>
  close(): Promise<void>
}
export interface FileHandleLike {
  getFile(): Promise<{ arrayBuffer(): Promise<ArrayBuffer> }>
  createWritable(): Promise<WritableLike>
}
export interface DirHandleLike {
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<FileHandleLike>
  removeEntry(name: string): Promise<void>
}

/** Names are flat ids; reject anything that could address another path. */
export function safeName(name: string): string {
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(name) || name === '.' || name === '..') throw new Error('invalid media name')
  return name
}

export class MediaStore {
  private readonly dir: DirHandleLike
  private readonly key: Uint8Array
  private readonly domain: Uint8Array
  constructor(dir: DirHandleLike, key: Uint8Array, domain: Uint8Array) {
    this.dir = dir
    this.key = key
    this.domain = domain
  }

  async put(name: string, plain: Uint8Array): Promise<void> {
    const sealed = await encryptChunked(this.key, this.domain, plain)
    const h = await this.dir.getFileHandle(safeName(name) + '.mmenc', { create: true })
    const w = await h.createWritable()
    await w.write(sealed)
    await w.close()
  }

  async get(name: string): Promise<Uint8Array> {
    const h = await this.dir.getFileHandle(safeName(name) + '.mmenc')
    const buf = new Uint8Array(await (await h.getFile()).arrayBuffer())
    return decryptChunked(this.key, buf)
  }

  async remove(name: string): Promise<void> {
    await this.dir.removeEntry(safeName(name) + '.mmenc')
  }
}

/** Real OPFS root; throws where unsupported (caller shows a "use a Chromium browser" message). */
export async function openOpfs(): Promise<DirHandleLike> {
  const s = (globalThis as { navigator?: { storage?: { getDirectory?: () => Promise<unknown> } } }).navigator?.storage
  if (!s?.getDirectory) throw new Error('OPFS is not available in this browser')
  return (await s.getDirectory()) as DirHandleLike
}
