// check: oneoff owner=ai-l1b-digests retire-after=never
// AI-L1b: read-only. Prints GitHub's published digests for the llama.cpp release assets and the HF etag/size of the GGUF.
const rel = await (await fetch('https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/b6000')).json()
for (const a of rel.assets ?? []) if (/win-(vulkan|cpu)-x64\.zip$/.test(a.name)) console.log(a.name, a.size, a.digest)
const h = await fetch('https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/a06e946bb6b655725eafa393f4a9745d460374c9/Qwen3-4B-Instruct-2507-Q4_K_M.gguf', { method: 'HEAD', redirect: 'manual' })
console.log('hf', h.status, h.headers.get('x-linked-etag'), h.headers.get('x-linked-size'), h.headers.get('content-length'))
