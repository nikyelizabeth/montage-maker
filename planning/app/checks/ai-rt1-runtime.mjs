// check: oneoff owner=ai-rt1-runtime retire-after=never
// AI-RT1 check (plain node, same route as ai-d1a-pin.mjs: no worker/IPC exists yet).
// 1. Pins the onnxruntime-web@1.22.0 dist files from cdn.jsdelivr.net through the production downloader (pin mode).
// 2. Pins the CLIP ViT-B/32 quantized vision + text ONNX files from Hugging Face (commit-pinned, etag cross-check).
// 3. Loads the runtime through loadOrtRuntime (hash re-verify + dynamic import), creates both sessions,
//    runs one image and one text embedding and logs ms per image.
// Run: node planning/app/checks/ai-rt1-runtime.mjs   (temp models folder; writes planning/app/pins/ort-web-1.22.0.json and clip-probe.json)
import '../../../test/ts-hooks.mjs'
import os from 'node:os'
import path from 'node:path'
import { mkdtemp, readFile, rm } from 'node:fs/promises'

const { downloadModel, writePin } = await import('../../../src/main/models/download.ts')
const { MODELS } = await import('../../../src/shared/models.ts')
const { loadOrtRuntime, createOrtSession, ortThreads } = await import('../../../src/main/index/ortRuntime.ts')

const THREADS = 1 // edit to try other counts; undefined = ortThreads()
const root = await mkdtemp(path.join(os.tmpdir(), 'mm-rt1-'))
const pinsDir = path.resolve('planning/app/pins')
const out = { threads: ortThreads() }
try {
  const rt = MODELS.find((m) => m.id === 'ort-web-1.22.0')
  const recs = await downloadModel(root, rt, { pinMode: true })
  await writePin(pinsDir, rt.id, recs)
  out.runtimePins = recs.map((r) => ({ file: r.file, size: r.size, sha256: r.sha256 }))

  // Same entry with the recorded pins filled in (what models.ts will contain).
  const pinned = { ...rt, files: rt.files.map((f) => ({ ...f, size: recs.find((r) => r.file === f.name).size, sha256: recs.find((r) => r.file === f.name).sha256 })) }
  const t0 = Date.now()
  const ort = await loadOrtRuntime({ root, entry: pinned, threads: THREADS })
  out.usedThreads = ort.env.wasm.numThreads
  out.loadMs = Date.now() - t0

  // CLIP files (commit resolved via the HF API; LFS files carry the x-linked-etag used for the cross-check).
  const repo = 'Xenova/clip-vit-base-patch32'
  const commit = (await (await fetch(`https://huggingface.co/api/models/${repo}`)).json()).sha
  const clip = {
    id: 'clip-probe', role: 'embed', licence: 'MIT', licenceUrl: `https://huggingface.co/${repo}/blob/${commit}/README.md`, revision: commit,
    files: ['vision_model_quantized.onnx', 'text_model_quantized.onnx'].map((n) => ({ name: n, url: `https://huggingface.co/${repo}/resolve/${commit}/onnx/${n}`, size: 0, sha256: '' }))
  }
  const cp = await downloadModel(root, clip, { pinMode: true })
  await writePin(pinsDir, 'clip-probe', cp)
  out.clipPins = cp.map((r) => ({ file: r.file, url: r.url, size: r.size, sha256: r.sha256, etag: r.etag }))

  const vision = await createOrtSession(ort, await readFile(path.join(root, 'clip-probe', 'vision_model_quantized.onnx')))
  const text = await createOrtSession(ort, await readFile(path.join(root, 'clip-probe', 'text_model_quantized.onnx')))
  out.visionIO = [vision.inputNames, vision.outputNames]
  out.textIO = [text.inputNames, text.outputNames]

  // One image: a real test photo resized to 224x224, CLIP normalisation.
  const sharp = (await import('sharp')).default
  const imgPath = process.argv[2] || (await (async () => {
    const { readdir } = await import('node:fs/promises')
    const dir = path.resolve('planning/spikes/tm/images')
    const f = (await readdir(dir)).find((n) => /\.(jpe?g|png)$/i.test(n))
    return path.join(dir, f)
  })())
  const raw = await sharp(imgPath).resize(224, 224, { fit: 'cover' }).removeAlpha().raw().toBuffer()
  const mean = [0.48145466, 0.4578275, 0.40821073]
  const std = [0.26862954, 0.26130258, 0.27577711]
  const px = new Float32Array(3 * 224 * 224)
  for (let i = 0; i < 224 * 224; i++) for (let c = 0; c < 3; c++) px[c * 224 * 224 + i] = (raw[i * 3 + c] / 255 - mean[c]) / std[c]
  const ortTensor = (await import('node:module')).createRequire(import.meta.url)
  void ortTensor
  const { Tensor } = ort
  const imgFeeds = { [vision.inputNames[0]]: new Tensor('float32', px, [1, 3, 224, 224]) }
  await vision.run(imgFeeds) // warm-up
  const times = []
  let img
  for (let i = 0; i < 5; i++) {
    const s = performance.now()
    img = await vision.run(imgFeeds)
    times.push(performance.now() - s)
  }
  const iv = img[vision.outputNames.find((n) => /image_embeds/.test(n)) ?? vision.outputNames[0]]
  out.imageMs = times.map((t) => Math.round(t))
  out.imageEmbedDim = iv.data.length

  // One text: fixed CLIP token ids for "a photo" (BOS 49406, "a" 320, "photo" 1125, EOS 49407), padded to 77.
  const ids = new BigInt64Array(77)
  ;[49406n, 320n, 1125n, 49407n].forEach((v, i) => (ids[i] = v))
  const mask = new BigInt64Array(77)
  mask.fill(1n, 0, 4)
  const textFeeds = {}
  for (const n of text.inputNames) textFeeds[n] = new Tensor('int64', /mask/.test(n) ? mask : ids, [1, 77])
  const ts = performance.now()
  const tr = await text.run(textFeeds)
  out.textMs = Math.round(performance.now() - ts)
  const tv = tr[text.outputNames.find((n) => /text_embeds/.test(n)) ?? text.outputNames[0]]
  out.textEmbedDim = tv.data.length
  const norm = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0))
  const dot = Array.from(iv.data).reduce((s, x, i) => s + x * tv.data[i], 0)
  out.cosine = Number((dot / (norm(Array.from(iv.data)) * norm(Array.from(tv.data)))).toFixed(4))
  out.ok = out.imageEmbedDim === 512 && out.textEmbedDim === 512
} catch (e) {
  out.error = String(e?.stack ?? e)
  process.exitCode = 1
} finally {
  await rm(root, { recursive: true, force: true })
}
console.log(JSON.stringify(out, null, 2))
