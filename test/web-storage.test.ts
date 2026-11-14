import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { MediaStore, safeName, type DirHandleLike } from '../web/src/storage'

function fakeDir(files: Map<string, Uint8Array>): DirHandleLike {
  return {
    async getFileHandle(name, opts) {
      if (!files.has(name) && !opts?.create) throw new Error('NotFound')
      return {
        async getFile() {
          const b = files.get(name)!
          return { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
        },
        async createWritable() {
          return { write: async (d: Uint8Array) => { files.set(name, new Uint8Array(d)) }, close: async () => {} }
        },
      }
    },
    async removeEntry(name) { files.delete(name) },
  }
}

test('MediaStore seals on disk and round-trips', async () => {
  const files = new Map<string, Uint8Array>()
  const store = new MediaStore(fakeDir(files), randomBytes(32), randomBytes(16))
  const plain = randomBytes(70000)
  await store.put('clip1', plain)
  const onDisk = files.get('clip1.mmenc')!
  assert.notDeepEqual(Buffer.from(onDisk.subarray(48, 200)), plain.subarray(0, 152))
  assert.deepEqual(Buffer.from(await store.get('clip1')), plain)
  await store.remove('clip1')
  await assert.rejects(store.get('clip1'))
})

test('wrong key cannot read; bad names rejected', async () => {
  const files = new Map<string, Uint8Array>()
  const domain = randomBytes(16)
  await new MediaStore(fakeDir(files), randomBytes(32), domain).put('a', randomBytes(100))
  await assert.rejects(new MediaStore(fakeDir(files), randomBytes(32), domain).get('a'))
  for (const bad of ['../x', 'a/b', '', '..', 'a\\b']) assert.throws(() => safeName(bad))
})
