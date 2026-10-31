export const mediaUrl = (file: string): string => `media://local/${encodeURIComponent(file)}`

/** Empties on-screen `<video>`, `<audio>` and `<img>` elements showing an encrypted Library item or one of its encrypted previews. */
export function unloadProtectedMedia(): void {
  for (const el of document.querySelectorAll<HTMLMediaElement | HTMLImageElement>('video, audio, img')) {
    const src = el.currentSrc || el.getAttribute('src') || ''
    if (!/mmlib%3A|\.mmenc/i.test(src)) continue
    if (el instanceof HTMLMediaElement) el.pause()
    el.removeAttribute('src')
    if (el instanceof HTMLMediaElement) el.load()
  }
}

export function moveItem<T extends { id: string }>(list: T[], fromId: string, toId: string): T[] {
  const from = list.findIndex((x) => x.id === fromId)
  const to = list.findIndex((x) => x.id === toId)
  if (from < 0 || to < 0 || from === to) return list
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
