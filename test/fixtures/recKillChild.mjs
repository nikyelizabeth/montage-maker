// Child process for test/recordingStore.test.ts: records N flushed blocks, reports the take id, then waits to be killed
// (the parent kills it abruptly, like a crash or a power cut). argv: storeModule root keyHex|- domainHex|- blocks
const [, , storeMod, root, keyHex, domainHex, blocksArg] = process.argv
const { RecordingStore } = await import(new URL(`file:///${storeMod.replace(/\\/g, '/')}`).href)
const prot = keyHex === '-' ? { protected: false } : { protected: true, domain: domainHex, key: () => Buffer.from(keyHex, 'hex') }
const store = new RecordingStore(root, () => prot)
const w = await store.begin({ sampleRate: 48000, channels: [2], startPosition: 0 })
const FRAMES = 256
for (let b = 0; b < Number(blocksArg); b++) {
  const s = new Float32Array(FRAMES * 2)
  for (let i = 0; i < FRAMES; i++) {
    const n = b * FRAMES + i
    s[i * 2] = n / 1048576
    s[i * 2 + 1] = -n / 1048576
  }
  await w.write(0, b * FRAMES, s)
}
process.stdout.write(`${w.id}\n`)
setInterval(() => {}, 1000)
