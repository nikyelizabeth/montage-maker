// Model manifest (AI plan 2.3): every downloadable model/runtime file is listed here with size and SHA-256.
// The hash is the trust anchor; the host rules only narrow where a download may come from.

export type ModelRole =
  | 'embed'
  | 'embed-runtime'
  | 'llm'
  | 'llm-runtime'
  | 'stt'
  | 'stt-runtime'
  | 'upscale'
  | 'interpolate'
  | 'live-track'

/** AE-1 enhance family roles (optional on-demand packs; never bundled in the installer). */
export const ENHANCE_ROLES = new Set<ModelRole>(['upscale', 'interpolate'])
export const isEnhanceRole = (role: ModelRole): boolean => ENHANCE_ROLES.has(role)

export type EnhanceInput = 'still' | 'frame' | 'frame-pair'
export type EnhancePrecision = 'fp32' | 'fp16' | 'int8' | 'other'

/**
 * Runtime hints for enhance/upscale/interpolate entries (HW-1). Advisory only until AE jobs land;
 * download/verify still uses `files` size + sha256 only.
 */
export interface EnhanceHints {
  inputs: readonly EnhanceInput[]
  /** Spatial scale factor; 1 = no spatial upscale (e.g. frame interpolate). */
  scale: number
  /** Preferred tile edge in px; 0 = full frame / not tiled. */
  tile: number
  /** Tile overlap in px. */
  overlap: number
  precision: EnhancePrecision
  /** Advisory peak VRAM in MiB; null = not measured for product labelling. */
  vramMb: number | null
  /** True when the model consumes more than one frame (interpolation / temporal). */
  temporal: boolean
}

export interface ModelFile {
  /** File name inside the model's folder: no separators, no "..". */
  name: string
  /** https URL on huggingface.co (40-hex commit) or github.com (release tag). */
  url: string
  size: number
  /** 64 lower-case hex, or '' while unpinned (refused outside a MM_MODEL_PIN=1 developer run). */
  sha256: string
}

export interface ModelEntry {
  id: string
  role: ModelRole
  files: ModelFile[]
  /** Display / ModelInfo licence summary (may combine code + weights). */
  licence: string
  licenceUrl: string
  revision: string
  /**
   * `llm-runtime` / `stt-runtime` only: the file names the zip may contain (flat, no folders after any
   * `extractPrefix` strip). Extraction refuses anything else, so a zip that grows a file after the pin is not unpacked.
   */
  extract?: string[]
  /**
   * `stt-runtime` only: single directory prefix inside the zip (e.g. `Release/`) stripped before flat-name checks.
   * Must match one flat directory name followed by a trailing slash.
   */
  extractPrefix?: string
  /**
   * Separate code vs weights licence pins (required for enhance roles). Existing embed/llm rows omit these
   * and keep a single `licence` field.
   */
  codeLicence?: string
  codeLicenceUrl?: string
  weightsLicence?: string
  weightsLicenceUrl?: string
  /** Required for enhance roles (`upscale` / `interpolate`). */
  enhance?: EnhanceHints
}

/** llama.cpp `llama-server` (MIT), plan L1a: a pinned release tag, two Windows builds, extracted to `<models>/llama/<id>/`. */
export const LLAMA_TAG = 'b6000'
export const LLAMA_SERVER_EXE = 'llama-server.exe'
export type LlamaVariant = 'vulkan' | 'cpu'
export const LLAMA_RUNTIME_IDS: Record<LlamaVariant, string> = { vulkan: `llama-${LLAMA_TAG}-vulkan`, cpu: `llama-${LLAMA_TAG}-cpu` }
const LLAMA_PINS: Record<LlamaVariant, { size: number; sha256: string }> = {
  vulkan: { size: 22983105, sha256: 'ec23abe97f35c2c2a6f59bf1c2202b447809412edbe0369b75958a786f113def' },
  cpu: { size: 14374025, sha256: 'b32ae2698268562f951c983cac8333607b9d5b546de17fd800a02fbc58b06b6d' }
}
const llamaZip = (v: LlamaVariant): string => `llama-${LLAMA_TAG}-bin-win-${v}-x64.zip`
/**
 * The real contents of the pinned b6000 Windows zips (listed from the hash-verified files in L1b). Extraction fails on
 * any file not named here, so this is the complete list; the Vulkan zip has the CPU files plus `ggml-vulkan.dll`.
 */
const LLAMA_CPU_FILES = [
  'llama-server.exe', 'llama.dll', 'mtmd.dll', 'ggml.dll', 'ggml-base.dll', 'ggml-rpc.dll', 'libcurl-x64.dll', 'libomp140.x86_64.dll',
  'ggml-cpu-alderlake.dll', 'ggml-cpu-haswell.dll', 'ggml-cpu-icelake.dll', 'ggml-cpu-sandybridge.dll', 'ggml-cpu-sapphirerapids.dll',
  'ggml-cpu-skylakex.dll', 'ggml-cpu-sse42.dll', 'ggml-cpu-x64.dll',
  'LICENSE-curl', 'LICENSE-httplib', 'LICENSE-jsonhpp', 'LICENSE-linenoise',
  'llama-batched-bench.exe', 'llama-bench.exe', 'llama-cli.exe', 'llama-gemma3-cli.exe', 'llama-gguf-split.exe', 'llama-imatrix.exe',
  'llama-llava-cli.exe', 'llama-minicpmv-cli.exe', 'llama-mtmd-cli.exe', 'llama-perplexity.exe', 'llama-quantize.exe',
  'llama-qwen2vl-cli.exe', 'llama-run.exe', 'llama-tokenize.exe', 'llama-tts.exe', 'rpc-server.exe'
]
const LLAMA_EXTRACT: Record<LlamaVariant, string[]> = {
  vulkan: [...LLAMA_CPU_FILES, 'ggml-vulkan.dll'],
  cpu: LLAMA_CPU_FILES
}

/**
 * whisper.cpp Windows CPU runtime (MIT) + ggml-base multilingual weights (OpenAI Whisper MIT).
 * Pins: GitHub release asset `digest` for b5907 `whisper-bin-x64.zip` (2026-11-22); HF x-linked-etag for ggml-base.bin.
 * CUDA GPU zip (~700 MB) deferred — CPU is the default; optional GPU can follow as a separate pin.
 */
export const WHISPER_TAG = 'b5907'
export const WHISPER_CLI_EXE = 'whisper-cli.exe'
export const WHISPER_RUNTIME_ID = `whisper-${WHISPER_TAG}-cpu`
export const WHISPER_RUNTIME_ZIP = 'whisper-bin-x64.zip'
export const WHISPER_RUNTIME_PIN = {
  size: 9168428,
  sha256: 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b'
} as const
/** Zip entries live under this single directory; stripped before flat-name allowlist checks. */
export const WHISPER_EXTRACT_PREFIX = 'Release/'
/** Full flat listing of b5907 `whisper-bin-x64.zip` after stripping `Release/` (hash-verified download). */
export const WHISPER_EXTRACT = [
  'SDL2.dll',
  'bench.exe',
  'command.exe',
  'ggml-base.dll',
  'ggml-cpu-alderlake.dll',
  'ggml-cpu-cannonlake.dll',
  'ggml-cpu-cascadelake.dll',
  'ggml-cpu-haswell.dll',
  'ggml-cpu-icelake.dll',
  'ggml-cpu-sandybridge.dll',
  'ggml-cpu-skylakex.dll',
  'ggml-cpu-sse42.dll',
  'ggml-cpu-x64.dll',
  'ggml.dll',
  'llama.dll',
  'main.exe',
  'parakeet-cli.exe',
  'parakeet-quantize.exe',
  'parakeet.dll',
  'stream.exe',
  'test-common-utf8.exe',
  'test-parakeet-full-diffusion.exe',
  'test-parakeet-full-gb1.exe',
  'test-parakeet-full-jfk.exe',
  'test-parakeet.exe',
  'test-vad-full.exe',
  'test-vad.exe',
  'test-whisper-buffer-loader.exe',
  'test-whisper-lang-detect-abort.exe',
  'test-whisper-zero-samples.exe',
  'wchess.exe',
  'whisper-bench.exe',
  'whisper-cli.exe',
  'whisper-command.exe',
  'whisper-lsp.exe',
  'whisper-quantize.exe',
  'whisper-server.exe',
  'whisper-stream.exe',
  'whisper-talk-llama.exe',
  'whisper-vad-speech-segments.exe',
  'whisper.dll'
] as const
export const WHISPER_MODEL_ID = 'whisper-ggml-base'
export const WHISPER_MODEL_FILE = 'ggml-base.bin'
export const WHISPER_MODEL_REPO = 'ggerganov/whisper.cpp'
export const WHISPER_MODEL_COMMIT = '5359861c739e955e79d9a303bcbc70fb988958b1'
export const WHISPER_MODEL_PIN = {
  size: 147951465,
  sha256: '60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe'
} as const

/** Assistant language model (decision D10): Qwen3-4B-Instruct-2507 Q4_K_M, Apache-2.0. */
export const LLM_MODEL_ID = 'qwen3-4b-instruct-2507-q4km'
export const LLM_MODEL_FILE = 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
export const LLM_REPO = 'unsloth/Qwen3-4B-Instruct-2507-GGUF'
export const LLM_COMMIT = 'a06e946bb6b655725eafa393f4a9745d460374c9'

/** onnxruntime-web WASM build (plan RT1, replaces N1): downloaded at run time, loaded only in the index utilityProcess. */
export const ORT_RUNTIME_ID = 'ort-web-1.22.0'
export const ORT_RUNTIME_ENTRY_FILE = 'ort.wasm.min.mjs'
const ORT_BASE = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'
export const YUNET_ID = 'yunet-2023mar'
export const YUNET_FILE = 'face_detection_yunet_2023mar.onnx'
const YUNET_REPO = 'opencv/face_detection_yunet'
// HF repo commit (manager-pinned 2026-11-21); upstream opencv_zoo f12e12798e8314f7c074a6656816c048dcc95b7a.
const YUNET_COMMIT = '3cc26e7f1014a5ee5d74a42acee58bafc9d0a310'

const ortFile =(name: string, size: number, sha256: string): ModelFile => ({ name, url: ORT_BASE + name, size, sha256 })

/** CLIP ViT-B/32 (int8) image + text towers and the BPE tokenizer data (plan E1). */
export const CLIP_MODEL_ID = 'clip-vit-b32-q'
export const CLIP_REPO = 'Xenova/clip-vit-base-patch32'
export const CLIP_COMMIT = '6b7c523703ae26e39be4b03774966f8571c7f523'
const clipFile = (name: string, dir: string, size: number, sha256: string): ModelFile => ({
  name,
  url: `https://huggingface.co/${CLIP_REPO}/resolve/${CLIP_COMMIT}/${dir}${name}`,
  size,
  sha256
})

/** Real-ESRGAN x4 still/frame upscale (AE-1); weights on demand — not in the installer. Pins: planning/research/recognition/models/real-esrgan.md. */
export const REAL_ESRGAN_X4_ID = 'real-esrgan-x4'
export const REAL_ESRGAN_X4_FILE = 'RealESRGAN_x4.pth'
export const REAL_ESRGAN_REPO = 'ai-forever/Real-ESRGAN'
export const REAL_ESRGAN_COMMIT = '8110204ebf8d25c031b66c26c2d1098aa831157e'

/** RIFE v4.9 frame interpolate (AE-1 related); ONNX on demand. Pins: planning/research/recognition/models/rife.md. */
export const RIFE49_ID = 'rife49'
export const RIFE49_FILE = 'rife49.onnx'
export const RIFE_REPO = 'edgetools/rife'
export const RIFE_COMMIT = '321b593c5f36c26f5b08fa2838dcf5eece382fa0'

/** Entries are added by the tasks that first download the real files (E1, L1a/L1b); pins are copied in from planning/app/pins. */
export const MODELS: readonly ModelEntry[] = [
  {
    id: ORT_RUNTIME_ID,
    role: 'embed-runtime',
    // Pinned 2026-11-03 by the first real download (planning/app/pins/ort-web-1.22.0.json). jsdelivr sends no
    // own-SHA header to cross-check, so these need human review before release (compare with the npm tarball).
    files: [
      ortFile(ORT_RUNTIME_ENTRY_FILE, 48259, '6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265'),
      ortFile('ort-wasm-simd-threaded.mjs', 20856, '30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8'),
      ortFile('ort-wasm-simd-threaded.wasm', 11210254, '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4')
    ],
    licence: 'MIT',
    licenceUrl: 'https://github.com/microsoft/onnxruntime/blob/v1.22.0/LICENSE',
    revision: 'onnxruntime-web@1.22.0'
  },
  {
    id: CLIP_MODEL_ID,
    role: 'embed',
    // Pinned 2026-11-03 (planning/app/pins/clip-probe.json, clip-tokenizer.json). The two ONNX files equal the Hugging Face
    // x-linked-etag; vocab.json and merges.txt are not LFS files, so they were cross-checked against the git blob id
    // of the tree API instead. Both kinds need human review before release.
    files: [
      clipFile('vision_model_quantized.onnx', 'onnx/', 89117001, '583fd1110a514667812fee7d684952aaf82a99b959760c8d7dca7e0ab9839299'),
      clipFile('text_model_quantized.onnx', 'onnx/', 64504507, '73baab855d406190da9faa498cfedf65f15cf309f4cc7385b7b032e6d08e5c3a'),
      clipFile('vocab.json', '', 862328, '5047b556ce86ccaf6aa22b3ffccfc52d391ea4accdab9c2f2407da5b742d4363'),
      clipFile('merges.txt', '', 524619, '9fd691f7c8039210e0fced15865466c65820d09b63988b0174bfe25de299051a')
    ],
    licence: 'MIT',
    licenceUrl: `https://huggingface.co/${CLIP_REPO}/blob/${CLIP_COMMIT}/README.md`,
    revision: CLIP_COMMIT
  },
  // The three entries below are UNPINNED (size 0, empty hash): the downloader refuses them, the dialog says "not available
  // in this build yet". L1b downloads them in the pin run (planning/app/pins/), copies size + hash + the real commit
  // and zip listing in here, and removes them from PENDING_PIN in test/models.test.ts.
  ...(['vulkan', 'cpu'] as const).map(
    (v): ModelEntry => ({
      id: LLAMA_RUNTIME_IDS[v],
      role: 'llm-runtime',
      // Pinned to the digests GitHub publishes for the release assets (API `digest`), checked 2026-11-03.
      files: [{ name: llamaZip(v), url: `https://github.com/ggml-org/llama.cpp/releases/download/${LLAMA_TAG}/${llamaZip(v)}`, ...LLAMA_PINS[v] }],
      licence: 'MIT',
      licenceUrl: 'https://github.com/ggml-org/llama.cpp/blob/master/LICENSE',
      revision: LLAMA_TAG,
      extract: LLAMA_EXTRACT[v]
    })
  ),
  {
    id: LLM_MODEL_ID,
    role: 'llm',
    // `main` is a placeholder: L1b pins the 40-hex commit (isPinnableUrl refuses anything else in a pin run).
    // Plan deviation (L1b): the Qwen org has no GGUF repo; unsloth's is Apache-2.0, not gated. The hash is Hugging Face's own
    // LFS sha256 (x-linked-etag) for this commit, not a hash of a downloaded copy.
    files: [{ name: LLM_MODEL_FILE, url: `https://huggingface.co/${LLM_REPO}/resolve/${LLM_COMMIT}/${LLM_MODEL_FILE}`, size: 2497281120, sha256: '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597' }],
    licence: 'Apache-2.0',
    licenceUrl: 'https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/blob/main/LICENSE',
    revision: LLM_COMMIT
  },
  // AE-1 / HW-1: optional enhance packs. Pinned hashes from Lane C/B research; nothing installed by default;
  // still/video enhance *jobs* stay deferred (AE-download activates weights; AE-still/video later).
  {
    id: REAL_ESRGAN_X4_ID,
    role: 'upscale',
    files: [
      {
        name: REAL_ESRGAN_X4_FILE,
        url: `https://huggingface.co/${REAL_ESRGAN_REPO}/resolve/${REAL_ESRGAN_COMMIT}/${REAL_ESRGAN_X4_FILE}`,
        size: 67040989,
        sha256: 'aa00f09ad753d88576b21ed977e97d634976377031b178acc3b5b238df463400'
      }
    ],
    licence: 'BSD-3-Clause (code); weights on-demand + legal packet',
    licenceUrl: 'https://github.com/xinntao/Real-ESRGAN/blob/master/LICENSE',
    revision: REAL_ESRGAN_COMMIT,
    codeLicence: 'BSD-3-Clause',
    codeLicenceUrl: 'https://github.com/xinntao/Real-ESRGAN/blob/master/LICENSE',
    weightsLicence: 'BSD-3-Clause (legal packet: training-data confirmation open — #1015/#1016)',
    weightsLicenceUrl: `https://huggingface.co/${REAL_ESRGAN_REPO}/tree/${REAL_ESRGAN_COMMIT}`,
    enhance: {
      inputs: ['still', 'frame'],
      scale: 4,
      tile: 400,
      overlap: 10,
      precision: 'fp32',
      vramMb: null,
      temporal: false
    }
  },
  {
    id: RIFE49_ID,
    role: 'interpolate',
    files: [
      {
        name: RIFE49_FILE,
        url: `https://huggingface.co/${RIFE_REPO}/resolve/${RIFE_COMMIT}/${RIFE49_FILE}`,
        size: 21458882,
        sha256: '76e4cef9ab42fa7dd4e8f6e4aba47462051e3faa969e4bca6479784fbab0ac6f'
      }
    ],
    licence: 'MIT',
    licenceUrl: 'https://github.com/hzwer/Practical-RIFE/blob/main/LICENSE',
    revision: RIFE_COMMIT,
    codeLicence: 'MIT',
    codeLicenceUrl: 'https://github.com/hzwer/Practical-RIFE/blob/main/LICENSE',
    weightsLicence: 'MIT',
    weightsLicenceUrl: `https://huggingface.co/${RIFE_REPO}/tree/${RIFE_COMMIT}`,
    enhance: {
      inputs: ['frame-pair'],
      scale: 1,
      tile: 0,
      overlap: 0,
      precision: 'fp32',
      vramMb: null,
      temporal: true
    }
  },
  // LIVE auto-framing: YuNet face detector (opencv_zoo 2023mar, MIT). Optional on-demand pack; downloaded only on
  // explicit user opt-in through the model manager (sha256 verified, refused on mismatch).
  {
    id: YUNET_ID,
    role: 'live-track',
    files: [
      {
        name: YUNET_FILE,
        url: `https://huggingface.co/${YUNET_REPO}/resolve/${YUNET_COMMIT}/${YUNET_FILE}`,
        size: 232589,
        sha256: '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4'
      }
    ],
    licence: 'MIT (Copyright (c) 2020 Shiqi Yu)',
    licenceUrl: 'https://github.com/opencv/opencv_zoo/blob/main/models/face_detection_yunet/LICENSE',
    revision: YUNET_COMMIT
  },
  // K9 auto-captions: whisper.cpp CPU runtime + ggml-base multilingual weights. On-demand only (never at app start).
  {
    id: WHISPER_RUNTIME_ID,
    role: 'stt-runtime',
    files: [
      {
        name: WHISPER_RUNTIME_ZIP,
        url: `https://github.com/ggml-org/whisper.cpp/releases/download/${WHISPER_TAG}/${WHISPER_RUNTIME_ZIP}`,
        ...WHISPER_RUNTIME_PIN
      }
    ],
    licence: 'MIT',
    licenceUrl: 'https://github.com/ggml-org/whisper.cpp/blob/master/LICENSE',
    revision: WHISPER_TAG,
    extract: [...WHISPER_EXTRACT],
    extractPrefix: WHISPER_EXTRACT_PREFIX
  },
  {
    id: WHISPER_MODEL_ID,
    role: 'stt',
    files: [
      {
        name: WHISPER_MODEL_FILE,
        url: `https://huggingface.co/${WHISPER_MODEL_REPO}/resolve/${WHISPER_MODEL_COMMIT}/${WHISPER_MODEL_FILE}`,
        ...WHISPER_MODEL_PIN
      }
    ],
    licence: 'MIT (OpenAI Whisper weights; whisper.cpp redistributes ggml convert)',
    licenceUrl: 'https://github.com/openai/whisper/blob/main/LICENSE',
    revision: WHISPER_MODEL_COMMIT,
    codeLicence: 'MIT',
    codeLicenceUrl: 'https://github.com/ggml-org/whisper.cpp/blob/master/LICENSE',
    weightsLicence: 'MIT',
    weightsLicenceUrl: 'https://github.com/openai/whisper/blob/main/LICENSE'
  }
]

export const MAX_MODEL_FILE_BYTES = 8 * 1024 ** 3
export const MAX_REDIRECTS = 5

const START_HOSTS = new Set(['huggingface.co', 'github.com'])
const REDIRECT_HOSTS = new Set(['huggingface.co', 'github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com'])
const RUNTIME_HOST = 'cdn.jsdelivr.net'
const RUNTIME_PATH = '/npm/onnxruntime-web@1.22.0/dist/'

/**
 * Whether a URL may be fetched at hop 0 (the manifest URL) or after a redirect. https only; exact hosts; `*.hf.co`
 * after a redirect. The `embed-runtime` role (and only it) uses cdn.jsdelivr.net, limited to the exact package path
 * at hop 0 and to that same host after a redirect; every other role refuses jsdelivr.
 */
export function isAllowedModelUrl(url: URL, hop: number, role?: ModelRole): boolean {
  if (url.protocol !== 'https:' || url.username || url.password) return false
  if (url.port && url.port !== '443') return false
  const host = url.hostname.toLowerCase()
  if (role === 'embed-runtime') return host === RUNTIME_HOST && (hop > 0 || url.pathname.startsWith(RUNTIME_PATH))
  if (hop === 0) return START_HOSTS.has(host)
  return REDIRECT_HOSTS.has(host) || (host.endsWith('.hf.co') && host.length > '.hf.co'.length)
}

/** Only commit-pinned Hugging Face URLs, GitHub release-tag URLs and the exact-version jsdelivr runtime path can be pinned (plan 2.3 rule a). */
export function isPinnableUrl(raw: string, role?: ModelRole): boolean {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return false
  }
  if (!isAllowedModelUrl(u, 0, role)) return false
  if (role === 'embed-runtime') return /^\/npm\/onnxruntime-web@1\.22\.0\/dist\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(u.pathname)
  if (u.hostname === 'huggingface.co') return /^\/[^/]+\/[^/]+\/resolve\/[0-9a-f]{40}\/[^/].*$/.test(u.pathname)
  return /^\/[^/]+\/[^/]+\/releases\/download\/[^/]+\/[^/]+$/.test(u.pathname)
}

export const isSafeFileName = (n: unknown): n is string =>
  typeof n === 'string' && n.length > 0 && n.length <= 200 && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(n) && !n.includes('..') && !/\.part$/i.test(n)

const SHA = /^[0-9a-f]{64}$/
const ROLES = new Set<string>([
  'embed',
  'embed-runtime',
  'llm',
  'llm-runtime',
  'stt',
  'stt-runtime',
  'upscale',
  'interpolate',
  'live-track'
])
const RUNTIME_EXTRACT_ROLES = new Set<ModelRole>(['llm-runtime', 'stt-runtime'])
const EXTRACT_PREFIX_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*\/$/
const ENHANCE_INPUTS = new Set<string>(['still', 'frame', 'frame-pair'])
const ENHANCE_PREC = new Set<string>(['fp32', 'fp16', 'int8', 'other'])

const httpsOk = (raw: unknown, label: string, errs: string[]): void => {
  try {
    if (typeof raw !== 'string' || new URL(raw).protocol !== 'https:') errs.push(label)
  } catch {
    errs.push(label)
  }
}

const validateEnhance = (at: string, e: ModelEntry, errs: string[]): void => {
  const h = e.enhance
  if (!h || typeof h !== 'object') {
    errs.push(`${at}: enhance role needs enhance hints`)
    return
  }
  if (!Array.isArray(h.inputs) || h.inputs.length === 0 || !h.inputs.every((i) => ENHANCE_INPUTS.has(i))) {
    errs.push(`${at}: bad enhance.inputs`)
  }
  if (typeof h.scale !== 'number' || !(h.scale >= 1) || !Number.isFinite(h.scale)) errs.push(`${at}: bad enhance.scale`)
  if (!Number.isInteger(h.tile) || h.tile < 0) errs.push(`${at}: bad enhance.tile`)
  if (!Number.isInteger(h.overlap) || h.overlap < 0) errs.push(`${at}: bad enhance.overlap`)
  if (h.tile > 0 && h.overlap >= h.tile) errs.push(`${at}: enhance.overlap must be < tile`)
  if (!ENHANCE_PREC.has(h.precision)) errs.push(`${at}: bad enhance.precision`)
  if (h.vramMb !== null && (!(typeof h.vramMb === 'number') || !Number.isFinite(h.vramMb) || h.vramMb < 0)) {
    errs.push(`${at}: bad enhance.vramMb`)
  }
  if (typeof h.temporal !== 'boolean') errs.push(`${at}: bad enhance.temporal`)
  if (typeof e.codeLicence !== 'string' || !e.codeLicence) errs.push(`${at}: missing codeLicence`)
  if (typeof e.weightsLicence !== 'string' || !e.weightsLicence) errs.push(`${at}: missing weightsLicence`)
  httpsOk(e.codeLicenceUrl, `${at}: bad codeLicenceUrl`, errs)
  httpsOk(e.weightsLicenceUrl, `${at}: bad weightsLicenceUrl`, errs)
}

/** Returns a list of problems (empty = valid). Unpinned (empty sha256) entries are valid here; see `unpinnedFiles`. */
export function validateManifest(entries: readonly ModelEntry[]): string[] {
  const errs: string[] = []
  const ids = new Set<string>()
  for (const e of entries) {
    const at = `model "${String(e?.id)}"`
    if (typeof e?.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(e.id)) errs.push(`${at}: bad id`)
    else if (ids.has(e.id)) errs.push(`${at}: duplicate id`)
    else ids.add(e.id)
    if (!ROLES.has(e?.role)) errs.push(`${at}: bad role`)
    if (typeof e?.licence !== 'string' || !e.licence) errs.push(`${at}: missing licence`)
    if (typeof e?.revision !== 'string' || !e.revision) errs.push(`${at}: missing revision`)
    httpsOk(e?.licenceUrl, `${at}: licenceUrl must be https`, errs)
    if (e?.extract !== undefined) {
      if (!RUNTIME_EXTRACT_ROLES.has(e.role)) errs.push(`${at}: extract list only for llm-runtime/stt-runtime`)
      else if (!Array.isArray(e.extract) || e.extract.length === 0 || !e.extract.every((n) => isSafeFileName(n) || /^LICENSE(-[a-z]+)?$/.test(n))) errs.push(`${at}: bad extract list`)
    } else if (RUNTIME_EXTRACT_ROLES.has(e?.role as ModelRole)) errs.push(`${at}: ${e.role} needs an extract list`)
    if (e?.extractPrefix !== undefined) {
      if (e.role !== 'stt-runtime') errs.push(`${at}: extractPrefix only for stt-runtime`)
      else if (typeof e.extractPrefix !== 'string' || !EXTRACT_PREFIX_RE.test(e.extractPrefix)) errs.push(`${at}: bad extractPrefix`)
    }
    if (isEnhanceRole(e?.role as ModelRole)) validateEnhance(at, e, errs)
    else if (e?.enhance !== undefined) errs.push(`${at}: enhance hints only for upscale/interpolate`)
    if (!Array.isArray(e?.files) || e.files.length === 0) {
      errs.push(`${at}: no files`)
      continue
    }
    const names = new Set<string>()
    for (const f of e.files) {
      const fa = `${at} file "${String(f?.name)}"`
      if (!isSafeFileName(f?.name)) errs.push(`${fa}: unsafe name`)
      else if (names.has(f.name.toLowerCase())) errs.push(`${fa}: duplicate name`)
      else names.add(f.name.toLowerCase())
      if (!Number.isInteger(f?.size) || f.size < 0 || f.size > MAX_MODEL_FILE_BYTES) errs.push(`${fa}: bad size`)
      if (typeof f?.sha256 !== 'string' || (f.sha256 !== '' && !SHA.test(f.sha256))) errs.push(`${fa}: bad sha256`)
      let ok = false
      try {
        ok = isAllowedModelUrl(new URL(f.url), 0, e.role)
      } catch {
        /* bad url */
      }
      if (!ok) errs.push(`${fa}: url not on an allowed host or not https`)
    }
  }
  return errs
}

/** Files with no pinned hash. Release prep asserts this is empty for the shipped MODELS. */
export const unpinnedFiles = (entries: readonly ModelEntry[]): string[] =>
  entries.flatMap((e) => e.files.filter((f) => !f.sha256 || !f.size).map((f) => `${e.id}/${f.name}`))

// ---- AI-P provider capability types (shared with assistant/providers.ts; not a second model manager) ----

/** Capability kinds a cloud/local provider may advertise. `context` is sized via `contextTokens`. */
export const PROVIDER_CAPABILITY_KINDS = ['tools', 'vision', 'audio', 'streaming', 'context'] as const
export type ProviderCapabilityKind = (typeof PROVIDER_CAPABILITY_KINDS)[number]

/** Boolean capability flags (everything except context window size). */
export type ProviderBooleanCapability = Exclude<ProviderCapabilityKind, 'context'>

/**
 * Capability matrix for one registered AI provider (AI-P).
 * Honest defaults for today's L7 text-only adapters: all booleans false, contextTokens null.
 */
export interface ProviderCapabilities {
  tools: boolean
  vision: boolean
  audio: boolean
  streaming: boolean
  /** Advertised context window in tokens; null = unknown / not advertised. */
  contextTokens: number | null
}

/** Structural check for registry fixtures and callers. */
export function isProviderCapabilities(v: unknown): v is ProviderCapabilities {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  for (const k of ['tools', 'vision', 'audio', 'streaming'] as const) {
    if (typeof o[k] !== 'boolean') return false
  }
  const ctx = o['contextTokens']
  if (ctx !== null && !(typeof ctx === 'number' && Number.isInteger(ctx) && ctx > 0)) return false
  return true
}

// ---- LA-1 local runtime descriptors (discovery only; not downloadable ModelEntry rows) ----

/** User-installed local AI runtimes discovered on loopback (never auto-installed). */
export type LocalRuntimeKind = 'ollama' | 'lmstudio'

/**
 * Descriptor for an optional external local runtime. Listed by the existing model manager —
 * never a second manager. Default bases are loopback only; main still re-checks via classifyLocalEndpoint.
 */
export interface LocalRuntimeDescriptor {
  kind: LocalRuntimeKind
  /** Stable id for settings / model manager rows. */
  id: string
  label: string
  /** Default base URL (no trailing slash). */
  defaultBaseUrl: string
  /** Path appended for model listing. */
  modelsPath: string
}

/** Built-in downloadable llama runtime stays in MODELS; these are external opt-in probes only. */
export const LOCAL_RUNTIME_DESCRIPTORS: readonly LocalRuntimeDescriptor[] = [
  {
    kind: 'ollama',
    id: 'local-ollama',
    label: 'Ollama',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    modelsPath: '/api/tags'
  },
  {
    kind: 'lmstudio',
    id: 'local-lmstudio',
    label: 'LM Studio',
    defaultBaseUrl: 'http://127.0.0.1:1234',
    modelsPath: '/v1/models'
  }
]

export function localRuntimeDescriptor(kind: LocalRuntimeKind): LocalRuntimeDescriptor | undefined {
  return LOCAL_RUNTIME_DESCRIPTORS.find((d) => d.kind === kind)
}
