import { app } from 'electron'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { demoMediaArgs } from './encoderArgs'
import { runFfmpeg } from './ffmpeg'

/**
 * Sample media for the demo project, generated once with FFmpeg into the app's data folder (nothing is
 * downloaded and none of the user's files are touched). A finished set is reused; an interrupted one is
 * thrown away and made again.
 */

const VERSION = 1
const SECONDS = 6

interface DemoFile {
  name: string
  args: string[]
}

// Private: x264 MP4 + AAC M4A as before. Public-safe has neither encoder: VP9 WebM + Opus (see demoMediaArgs).
const ENC = demoMediaArgs()
const V = ENC.videoExt

const video = (src: string, extra: string[] = []): string[] => ['-f', 'lavfi', '-i', src, ...extra, '-t', String(SECONDS), ...ENC.video]

/** A gentle arpeggio: notes a minor third apart, four a second, each fading out. */
const MUSIC =
  "aevalsrc='0.18*sin(2*PI*t*220*pow(2,3*mod(floor(t*4),5)/12))*(1-mod(t*4,1))+0.08*sin(2*PI*t*110*pow(2,5*mod(floor(t/2),3)/12)):s=44100:c=stereo'"

const FILES: DemoFile[] = [
  { name: `Demo 1 - colour bars${V}`, args: video('smptehdbars=size=1280x720:rate=30') },
  { name: `Demo 2 - test pattern${V}`, args: video('testsrc2=size=1280x720:rate=30') },
  { name: `Demo 3 - fractal zoom${V}`, args: video('mandelbrot=size=1280x720:rate=30') },
  { name: `Demo 4 - cells${V}`, args: video('life=size=320x180:rate=30:mold=10:ratio=0.2:death_color=#1b2a4a:life_color=#9fd3ff', ['-vf', 'scale=1280:720:flags=neighbor']) },
  { name: `Demo 5 - portrait${V}`, args: video('testsrc=size=720x1280:rate=30') },
  {
    name: 'Demo 6 - gradient.png',
    args: ['-f', 'lavfi', '-i', 'color=c=black:size=1280x720', '-vf', "geq=r='X/W*255':g='Y/H*200':b='128+100*sin(X/90)'", '-frames:v', '1']
  },
  { name: `Demo music${ENC.musicExt}`, args: ['-f', 'lavfi', '-i', MUSIC, '-t', '24', '-af', 'afade=t=in:d=1,afade=t=out:st=22:d=2', ...ENC.music] }
]

export const demoDir = (): string => path.join(app.getPath('userData'), 'demo-media')

async function complete(dir: string): Promise<boolean> {
  try {
    const info = JSON.parse(await readFile(path.join(dir, '.demo.json'), 'utf8')) as { version?: number }
    if (info.version !== VERSION) return false
    for (const f of FILES) if (!(await stat(path.join(dir, f.name))).size) return false
    return true
  } catch {
    return false
  }
}

let making: Promise<{ dir: string; files: string[] }> | null = null

/** The demo media folder, generating it first if needed. */
export function prepareDemo(): Promise<{ dir: string; files: string[] }> {
  making ??= (async () => {
    const dir = demoDir()
    const files = FILES.map((f) => path.join(dir, f.name))
    if (await complete(dir)) return { dir, files }
    const part = `${dir}.part`
    await rm(part, { recursive: true, force: true })
    await mkdir(part, { recursive: true })
    for (const f of FILES) await runFfmpeg([...f.args, path.join(part, f.name)])
    await writeFile(path.join(part, '.demo.json'), JSON.stringify({ version: VERSION, made: new Date().toISOString() }))
    await rm(dir, { recursive: true, force: true })
    await rename(part, dir)
    return { dir, files }
  })().finally(() => {
    making = null
  })
  return making
}
