// check: oneoff owner=u4b-clean retire-after=never
// Removes everything the installed-update test left under %TEMP%\mm-u4b\ (data, project copy, builds, install).
// Stops any "Montage Maker U4b" process first and runs the test uninstaller if an install is still there.
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

const root = path.join(tmpdir(), 'mm-u4b')
// What is running that could block an install (names only).
console.log(String(spawnSync('tasklist', ['/FO', 'CSV', '/NH']).stdout).split('\n').filter((l) => /montage|u4b|setup/i.test(l)).map((l) => l.split(',')[0]).join(' ') || 'no Montage/Setup processes')
for (const n of ['Montage Maker U4b.exe', 'Montage-Maker-Setup-1.5.98-preview.1.exe', 'Montage-Maker-Setup-1.5.99-preview.1.exe']) spawnSync('taskkill', ['/IM', n, '/F', '/T'], { stdio: 'ignore' })
spawnSync('taskkill', ['/IM', 'Montage Maker U4b.exe', '/F'], { stdio: 'ignore' })
const inst = path.join(root, 'inst')
const un = path.join(inst, 'Uninstall Montage Maker U4b.exe')
if (existsSync(un)) spawnSync(un, ['/S', `_?=${inst}`], { windowsVerbatimArguments: true, timeout: 120000 })
const targets = process.argv.includes('--all') ? [root] : [inst, path.join(root, 'data'), path.join(root, 'proj')]
// An installer or helper started by the app may still hold files for a moment: retry, then say what is left.
for (const t of targets) {
  for (let i = 0; i < 8; i++) {
    try { rmSync(t, { recursive: true, force: true }); break } catch (e) {
      spawnSync('taskkill', ['/IM', 'Montage Maker U4b.exe', '/F'], { stdio: 'ignore' })
      spawnSync('taskkill', ['/IM', 'Montage-Maker-Setup-1.5.99-preview.1.exe', '/F'], { stdio: 'ignore' })
      spawnSync('taskkill', ['/IM', 'Uninstall Montage Maker U4b.exe', '/F'], { stdio: 'ignore' })
      if (i === 7) console.log(`could not remove ${t}: ${e.code}`)
      else spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},2500)'])
    }
  }
}
console.log('done', targets.join(', '))
