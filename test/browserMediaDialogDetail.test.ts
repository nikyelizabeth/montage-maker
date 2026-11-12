/**
 * FIX-browser-page-media-previews-formats-a: dialog item line uses describeMedia (includes format).
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeMedia, type MediaItem } from '../src/shared/pageMedia'
import { readSource } from './helpers/source'

const src = (p: string): string => readSource(new URL(`../${p}`, import.meta.url))

const item = (o: Partial<MediaItem>): MediaItem => ({
  id: o.id ?? 'x',
  kind: o.kind ?? 'image',
  url: o.url ?? 'https://s.test/a.jpg',
  title: o.title ?? 'a',
  source: o.source ?? 'page',
  certainty: o.certainty ?? 'likely',
  note: o.note ?? '',
  width: o.width ?? 1920,
  height: o.height ?? 1080,
  duration: o.duration ?? null,
  size: o.size ?? null,
  mime: o.mime ?? '',
  thumb: o.thumb ?? '',
  group: o.group ?? 'g',
  small: o.small ?? false,
  format: o.format,
  noThumb: o.noThumb
})

test('describeMedia includes signature/container format for the dialog line', () => {
  assert.match(describeMedia(item({ format: 'JPEG', width: 1920, height: 1080 })), /1920 × 1080 · JPEG/)
  assert.match(describeMedia(item({ kind: 'video', url: 'https://a.test/v.mp4', width: 1280, height: 720 })), /1280 × 720 · MP4/)
})

test('media dialog openers pass describeMedia as detail; sheet renders ev.detail', () => {
  const page = src('src/renderer/src/components/PageMedia.tsx')
  assert.match(page, /detail:\s*sel\.length === 1 \? describeMedia\(sel\[0\]!\) : ''/)
  const main = src('src/main/browser.ts')
  assert.match(main, /detail:\s*describeMedia\(item\)/)
  const dlg = src('src/renderer/src/components/BrowserMediaDialog.tsx')
  assert.match(dlg, /const detail = ev\.detail/)
  assert.match(dlg, /media-dialog-source/)
  assert.doesNotMatch(dlg, /ev\.kinds\.length === 1 \? ev\.kinds\[0\]/)
  const menu = src('src/shared/browserMenu.ts')
  assert.match(menu, /detail:\s*string/)
})
