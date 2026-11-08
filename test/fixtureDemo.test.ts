import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { readMusic } from '../src/shared/music/model'

test('fixture:demo --kind video writes 8 real clips, 3 audio rows and real title/caption texts', () => {
  const out = mkdtempSync(path.join(os.tmpdir(), 'mm-fixture-test-'))
  try {
    const r = spawnSync(process.execPath, ['--import', './test/ts-hooks.mjs', 'scripts/fixture-demo.mjs', '--kind', 'video', '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const info = JSON.parse(r.stdout)
    const project = JSON.parse(readFileSync(info.projects[0], 'utf8'))
    assert.equal(project.media.length, 8)
    assert.deepEqual(project.audio.map((a: { title: string }) => a.title), ['Voiceover', 'Music', 'Effects'])
    const texts = project.arrangement.texts as { name: string; kind: string; blocks: unknown[] }[]
    assert.deepEqual(texts.map((t) => t.name), ['Title', 'Captions'])
    assert.equal(texts[1].blocks.length, 3)
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})

test('fixture:demo --kind music writes a valid populated music project in a temp profile', () => {
  const out = mkdtempSync(path.join(os.tmpdir(), 'mm-fixture-test-'))
  try {
    const r = spawnSync(process.execPath, ['--import', './test/ts-hooks.mjs', 'scripts/fixture-demo.mjs', '--kind', 'music', '--out', out], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const info = JSON.parse(r.stdout)
    assert.equal(info.projects.length, 1)
    const project = JSON.parse(readFileSync(info.projects[0], 'utf8'))
    const read = readMusic(project.music)
    assert.equal(read.status, 'ok')
    if (read.status !== 'ok') return
    const names = read.section.tracks.map((t) => t.name)
    for (const n of ['Kick', 'Snare', 'Bass', 'Guitar', 'Vox', 'Prophet', 'Drum Bus']) assert.ok(names.includes(n), n)
    assert.deepEqual(read.section.markers.map((m) => m.name), ['Intro', 'Verse 1', 'Chorus', 'Verse 2', 'Outro'])
    assert.ok((read.section.takes ?? []).length >= 4)
  } finally {
    rmSync(out, { recursive: true, force: true })
  }
})
