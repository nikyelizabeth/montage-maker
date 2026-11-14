// One-shot / idempotent: prepend `// check: ...` to every planning/app/checks/*.mjs that lacks a tag.
// Classification via classifyCheckFile (lib.mjs). Writes uncertain list to stdout JSON.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyCheckFile, formatCheckTagLine, parseCheckTag } from './lib.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const dir = path.join(root, 'planning', 'app', 'checks')
const dry = process.argv.includes('--dry')
const retag = process.argv.includes('--retag')
const uncertain = []
let tagged = 0
let skipped = 0
let retagged = 0

for (const name of fs.readdirSync(dir).sort()) {
  if (!name.endsWith('.mjs')) continue
  const file = path.join(dir, name)
  const text = fs.readFileSync(file, 'utf8')
  const existing = parseCheckTag(text)
  const c = classifyCheckFile(name)
  if (c.confidence === 'uncertain') uncertain.push({ file: name, ...c })
  const line = formatCheckTagLine(c)
  if (existing) {
    if (retag) {
      const next = text.replace(/^\/\/\s*check:\s*.*\r?\n/, `${line}\n`)
      if (next !== text) {
        if (!dry) fs.writeFileSync(file, next)
        retagged++
      } else skipped++
    } else skipped++
    continue
  }
  if (!dry) fs.writeFileSync(file, `${line}\n${text}`)
  tagged++
}

console.log(JSON.stringify({ tagged, skipped, retagged, uncertainCount: uncertain.length, uncertain, dry }, null, 2))
