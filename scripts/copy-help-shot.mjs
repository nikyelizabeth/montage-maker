// Copies a harness screenshot into docs/help/ (no shell mkdir/cp needed).
// Usage: npm run help:shot -- <planning/app/shots/x.png> <docs/help/<area>/images/x.png>
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const [srcArg, destArg] = process.argv.slice(2)
if (!srcArg || !destArg) {
  console.error('usage: help:shot <planning/app/shots/x.png> <docs/help/.../x.png>')
  process.exit(2)
}
const src = path.resolve(root, srcArg)
const dest = path.resolve(root, destArg)
const within = (p, dir) => {
  const rel = path.relative(path.resolve(root, dir), p)
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
}
if (!within(src, 'planning/app/shots')) {
  console.error('source must be under planning/app/shots/')
  process.exit(2)
}
if (!within(dest, 'docs/help')) {
  console.error('destination must be under docs/help/')
  process.exit(2)
}
if (!/\.(png|jpe?g|webp)$/i.test(dest) || !/\.(png|jpe?g|webp)$/i.test(src)) {
  console.error('only .png/.jpg/.webp allowed')
  process.exit(2)
}
fs.mkdirSync(path.dirname(dest), { recursive: true })
fs.copyFileSync(src, dest)
console.log(`copied ${path.relative(root, src)} -> ${path.relative(root, dest)} (${fs.statSync(dest).size} bytes)`)
