// check: oneoff owner=ai-rt1-inspect retire-after=never
// Prints the code around the module loader (Kt) and the Jt/R definitions in the runtime entry file (diagnostic for RT1 loading in Node).
const src = await (await fetch('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs')).text()
for (const re of [/Kt=async/g, /Jt=/g, /,R=/g]) {
  for (const m of src.matchAll(re)) console.log(re.source, '@', m.index, '::', src.slice(Math.max(0, m.index - 100), m.index + 700).replace(/\s+/g, ' '), '\n')
}
