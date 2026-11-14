// check: oneoff owner=ai-e1-pin-tokenizer retire-after=never
// AI-E1: pins vocab.json and merges.txt of the CLIP repo (non-LFS files have no x-linked-etag, so the cross-check is
// the git blob id from the tree API: sha1("blob <size>\0" + bytes) must equal it) and records size + sha256.
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const repo = 'Xenova/clip-vit-base-patch32'
const commit = '6b7c523703ae26e39be4b03774966f8571c7f523'
const tree = await (await fetch(`https://huggingface.co/api/models/${repo}/tree/${commit}`)).json()
const out = []
for (const name of ['vocab.json', 'merges.txt']) {
  const url = `https://huggingface.co/${repo}/resolve/${commit}/${name}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  const oid = tree.find((f) => f.path === name)?.oid
  const git = createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex')
  if (git !== oid) throw new Error(`${name}: git blob id ${git} != tree oid ${oid}`)
  out.push({ id: 'clip-vit-b32-q', file: name, url, size: buf.length, sha256: createHash('sha256').update(buf).digest('hex'), etag: `git-blob:${oid}` })
}
const dir = path.resolve('planning/app/pins')
await mkdir(dir, { recursive: true })
await writeFile(path.join(dir, 'clip-tokenizer.json'), JSON.stringify(out, null, 2))
console.log(JSON.stringify(out, null, 2))
