// check: oneoff owner=ai-e1-tree retire-after=never
// AI-E1: list the files of the CLIP repo at the pinned commit with their LFS flag / sha, to see what can be pinned.
const repo = 'Xenova/clip-vit-base-patch32'
const commit = '6b7c523703ae26e39be4b03774966f8571c7f523'
const res = await fetch(`https://huggingface.co/api/models/${repo}/tree/${commit}?recursive=1`)
const list = await res.json()
console.log(JSON.stringify(list.filter((f) => /tokenizer|vocab|merges|preprocessor|config|onnx\/(vision|text)_model_quantized/.test(f.path)).map((f) => ({ path: f.path, size: f.size, lfs: f.lfs ?? null, oid: f.oid })), null, 1))
