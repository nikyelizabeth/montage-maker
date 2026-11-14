// check: regression owner=agents retire-after=never
// Waits (foreground, max ~9 min) until a file contains a regex, so an agent can wait for a background build.
// Run: node planning/app/checks/wait-for-text.mjs <file> <regex>   exit 0 = found (prints the matching lines), 2 = still waiting
import { existsSync, readFileSync } from 'node:fs'

const [file, pattern] = process.argv.slice(2)
const re = new RegExp(pattern, 'm')
const until = Date.now() + 540_000
while (Date.now() < until) {
  const text = existsSync(file) ? readFileSync(file, 'utf8') : ''
  if (re.test(text)) {
    console.log(text.split(/\r?\n/).filter((l) => re.test(l)).join('\n'))
    process.exit(0)
  }
  await new Promise((r) => setTimeout(r, 5000))
}
console.log('still waiting')
process.exit(2)
