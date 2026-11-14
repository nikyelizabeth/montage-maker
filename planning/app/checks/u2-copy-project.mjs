// check: oneoff owner=u2-copy-project retire-after=never
// Copies the spike project into the isolated temp folder so a test may save over the copy, never the original.
import { copyFileSync, mkdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const dir = join(tmpdir(), 'mm-c', 'u2-projects')
mkdirSync(dir, { recursive: true })
const dest = join(dir, 'u2-test.montage.json')
copyFileSync('planning/spikes/tm/f1.montage.json', dest)
console.log(dest, statSync(dest).mtimeMs)
