// CLIP BPE tokenizer (AI plan E1): pure, no dependencies. Reproduces OpenAI's `SimpleTokenizer` from `vocab.json` +
// `merges.txt` (the same data as the model's tokenizer.json). Output is [BOS, ...tokens, EOS], cut to 77.
export const CLIP_BOS = 49406
export const CLIP_EOS = 49407
export const CLIP_CONTEXT = 77
/** OpenAI uses the first 49152 - 256 - 2 merges after the version header line. */
const MERGE_COUNT = 49152 - 256 - 2

const PATTERN = /<\|startoftext\|>|<\|endoftext\|>|'s|'t|'re|'ve|'m|'ll|'d|\p{L}+|\p{N}|[^\s\p{L}\p{N}]+/giu

/** GPT-2 byte -> printable unicode table (so BPE never sees raw control bytes). */
function byteEncoder(): string[] {
  const bs: number[] = []
  for (let b = 33; b <= 126; b++) bs.push(b)
  for (let b = 161; b <= 172; b++) bs.push(b)
  for (let b = 174; b <= 255; b++) bs.push(b)
  const table: string[] = new Array(256)
  let n = 0
  for (let b = 0; b < 256; b++) {
    if (bs.includes(b)) table[b] = String.fromCharCode(b)
    else table[b] = String.fromCharCode(256 + n++)
  }
  return table
}

export class ClipTokenizer {
  private readonly ranks = new Map<string, number>()
  private readonly cache = new Map<string, string[]>()
  private readonly bytes = byteEncoder()
  private readonly encoder = new TextEncoder()

  private readonly vocab: Readonly<Record<string, number>>

  constructor(vocab: Readonly<Record<string, number>>, merges: readonly string[]) {
    this.vocab = vocab
    // `merges` are the raw lines of merges.txt without the "#version" header.
    merges.slice(0, MERGE_COUNT).forEach((m, i) => this.ranks.set(m, i))
  }

  /** From the raw file texts of vocab.json and merges.txt. */
  static fromFiles(vocabJson: string, mergesTxt: string): ClipTokenizer {
    const vocab = JSON.parse(vocabJson) as Record<string, number>
    const lines = mergesTxt.split('\n')
    if (lines[0]?.startsWith('#version')) lines.shift()
    return new ClipTokenizer(vocab, lines.filter((l) => l.length > 0))
  }

  private bpe(token: string): string[] {
    const hit = this.cache.get(token)
    if (hit) return hit
    let word = [...token]
    word[word.length - 1] += '</w>'
    while (word.length > 1) {
      let best = -1
      let bestRank = Infinity
      for (let i = 0; i < word.length - 1; i++) {
        const r = this.ranks.get(word[i] + ' ' + word[i + 1])
        if (r !== undefined && r < bestRank) {
          bestRank = r
          best = i
        }
      }
      if (best < 0) break
      word = [...word.slice(0, best), word[best] + word[best + 1], ...word.slice(best + 2)]
    }
    if (this.cache.size > 20000) this.cache.clear()
    this.cache.set(token, word)
    return word
  }

  /** Token ids without BOS/EOS. Unknown pieces are skipped (cannot happen with the real vocabulary). */
  encodeRaw(text: string): number[] {
    const clean = text.replace(/\s+/g, ' ').trim().toLowerCase()
    const ids: number[] = []
    for (const m of clean.matchAll(PATTERN)) {
      const token = [...this.encoder.encode(m[0])].map((b) => this.bytes[b]).join('')
      for (const piece of this.bpe(token)) {
        const id = this.vocab[piece]
        if (typeof id === 'number') ids.push(id)
      }
    }
    return ids
  }

  /** [BOS, ids (cut to context - 2), EOS]; no padding. */
  encode(text: string, context: number = CLIP_CONTEXT): number[] {
    const raw = this.encodeRaw(text).slice(0, Math.max(0, context - 2))
    return [CLIP_BOS, ...raw, CLIP_EOS]
  }
}
