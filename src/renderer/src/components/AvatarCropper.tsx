import { useEffect, useRef, useState } from 'react'
import { encodeAvatar } from '../avatarEncode'

/** Circle crop for a profile picture: zoom and move the picture inside the circle, then use it. Local only. */
export function AvatarCropper({
  src,
  busy,
  onUse,
  onCancel,
  onError
}: {
  src: string
  busy: boolean
  onUse: (base64: string) => void
  onCancel: () => void
  onError: (text: string) => void
}): React.JSX.Element {
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [px, setPx] = useState(0)
  const [py, setPy] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const SIDE = 128

  useEffect(() => {
    const i = new Image()
    i.onload = () => setImg(i)
    i.onerror = () => onError('That picture could not be read.')
    i.src = src
  }, [src, onError])

  useEffect(() => {
    const c = canvas.current
    const g = c?.getContext('2d')
    if (!c || !g || !img) return
    const w = img.naturalWidth
    const h = img.naturalHeight
    const size = Math.max(1, Math.min(w, h) / zoom)
    const sx = (w - size) / 2 + px * ((w - size) / 2)
    const sy = (h - size) / 2 + py * ((h - size) / 2)
    g.clearRect(0, 0, SIDE, SIDE)
    g.drawImage(img, sx, sy, size, size, 0, 0, SIDE, SIDE)
  }, [img, zoom, px, py])

  return (
    <div className="field avatar-cropper">
      <canvas ref={canvas} width={SIDE} height={SIDE} aria-label="Picture preview" style={{ width: SIDE, height: SIDE, borderRadius: '50%', border: '2px solid var(--border)' }} />
      <label>
        <span>Zoom</span>
        <input type="range" min={1} max={4} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      </label>
      <label>
        <span>Left / right</span>
        <input type="range" min={-1} max={1} step={0.05} value={px} disabled={zoom === 1 && !!img && img.naturalWidth <= img.naturalHeight} onChange={(e) => setPx(Number(e.target.value))} />
      </label>
      <label>
        <span>Up / down</span>
        <input type="range" min={-1} max={1} step={0.05} value={py} disabled={zoom === 1 && !!img && img.naturalHeight <= img.naturalWidth} onChange={(e) => setPy(Number(e.target.value))} />
      </label>
      <div>
        <button
          type="button"
          disabled={busy || !img}
          onClick={() => {
            if (!img) return
            const r = encodeAvatar(img, img.naturalWidth, img.naturalHeight, zoom, px, py)
            if (r.ok) onUse(r.base64)
            else onError(r.error)
          }}
        >
          Use this picture
        </button>{' '}
        <button type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}
