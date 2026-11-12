// Prints the pixel size of PNG files (IHDR only): `npm run qa:ui:size -- <file.png> ...`. Used to tell a stale baseline from a harness size change.
import { readFileSync } from 'node:fs'

for (const f of process.argv.slice(2)) {
  try {
    const b = readFileSync(f)
    console.log(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}  ${f}`)
  } catch (e) {
    console.log(`missing  ${f}`)
  }
}
