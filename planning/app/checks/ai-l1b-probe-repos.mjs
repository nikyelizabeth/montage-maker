// check: oneoff owner=ai-l1b-probe-repos retire-after=never
// AI-L1b: read-only probe of which Hugging Face repos answer for the assistant model (status + license + gguf file list).
for (const r of ['Qwen/Qwen3-4B-Instruct-2507-GGUF', 'Qwen/Qwen3-4B-Instruct-2507', 'unsloth/Qwen3-4B-Instruct-2507-GGUF', 'bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF', 'lmstudio-community/Qwen3-4B-Instruct-2507-GGUF']) {
  try {
    const res = await fetch(`https://huggingface.co/api/models/${r}`)
    const j = res.ok ? await res.json() : null
    console.log(r, res.status, j ? { sha: j.sha, gated: j.gated, license: j.cardData?.license, ggufs: (j.siblings ?? []).map((s) => s.rfilename).filter((n) => /Q4_K_M\.gguf$/.test(n)) } : '')
  } catch (e) {
    console.log(r, 'ERR', e.message)
  }
}
