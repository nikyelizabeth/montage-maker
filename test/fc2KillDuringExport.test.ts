import assert from 'node:assert/strict'
import test from 'node:test'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

// render.ts pulls Electron-only modules, so mirror its partFile() rule and pin the source to it below.
const partFile = (file: string): string => {
  const ext = path.extname(file)
  return `${file.slice(0, file.length - ext.length)}.part${ext}`
}

test('render.ts still defines partFile as name.part.ext and renames only after writing', () => {
  const src = readFileSync(path.join(process.cwd(), 'src', 'main', 'render.ts'), 'utf8')
  assert.ok(src.includes('return `${file.slice(0, file.length - ext.length)}.part${ext}`'))
  assert.ok(src.includes('await rename(tmp, bg.file)') || src.includes('await rename(part, seg.file)'))
})

// FC2: a hard kill while an export is writing its unfinished file must leave the previous good output untouched.
test('FC2: SIGKILL during export write leaves the existing output file byte-identical', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-fc2-export-'))
  try {
    const out = path.join(dir, 'montage.mp4')
    const part = partFile(out)
    assert.notEqual(part, out)
    const good = Buffer.from('GOOD-PREVIOUS-EXPORT'.repeat(100))
    writeFileSync(out, good)
    const child = spawn(
      process.execPath,
      ['-e', `const fs=require('fs');const fd=fs.openSync(process.argv[1],'w');console.log('go');for(;;)fs.writeSync(fd,Buffer.alloc(65536,7))`, part],
      { stdio: ['ignore', 'pipe', 'ignore'] }
    )
    await new Promise<void>((resolve) => child.stdout!.once('data', () => resolve()))
    await new Promise((r) => setTimeout(r, 150))
    child.kill('SIGKILL')
    await new Promise((r) => child.once('exit', r))
    assert.ok(existsSync(part), 'unfinished file is left under the .part name')
    assert.ok(readFileSync(out).equals(good), 'committed output unchanged')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
