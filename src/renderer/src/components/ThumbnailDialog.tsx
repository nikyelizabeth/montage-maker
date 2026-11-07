import { useEffect, useMemo, useRef, useState } from 'react'
import { isProtectedPath } from '../../../shared/library'
import { ASPECTS, MAX_CROP_ZOOM, canEmbedCover, cropRect, outputSize } from '../../../shared/thumbCrop'
import { GIF_EXTS, IMAGE_EXTS, VIDEO_EXTS, type MediaKind } from '../../../shared/types'
import { holdCapture, lastCapture } from '../preview/capture'
import { useProjectState } from '../store/project'
import { closeThumbnailDialog, useThumbnailRequest, type ThumbTarget } from '../store/thumbDialog'
import { mediaUrl } from '../util'
import { refreshThumb } from './Thumb'

const extOf = (f: string): string => f.slice(f.lastIndexOf('.')).toLowerCase()
const kindOf = (f: string): MediaKind | null => {
  const e = extOf(f)
  return IMAGE_EXTS.includes(e) ? 'image' : GIF_EXTS.includes(e) ? 'gif' : VIDEO_EXTS.includes(e) ? 'video' : null
}
const errText = (e: unknown): string => (e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '') : String(e))

type Source = { kind: 'capture' } | { kind: 'file'; path: string; media: MediaKind }
type Pic = HTMLImageElement | HTMLVideoElement

/**
 * Choose, frame and apply a thumbnail or cover (spec 25): from the held preview capture, project media or a
 * file, with a frame picker for videos and a crop/reposition step, then Apply to an explicit target.
 */
export function ThumbnailDialog(): React.JSX.Element | null {
  const req = useThumbnailRequest()
  if (!req) return null
  return <Dialog key={JSON.stringify(req)} initial={req.target} useCapture={!!req.useCapture} />
}

function Dialog({ initial, useCapture }: { initial: ThumbTarget; useCapture: boolean }): React.JSX.Element {
  const ps = useProjectState()
  const [target, setTarget] = useState<ThumbTarget>(initial)
  const [src, setSrc] = useState<Source | null>(useCapture && lastCapture() ? { kind: 'capture' } : null)
  const [aspect, setAspect] = useState('free')
  const [zoom, setZoom] = useState(1)
  const [px, setPx] = useState(0.5)
  const [py, setPy] = useState(0.5)
  const [at, setAt] = useState(0)
  const [dur, setDur] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [tick, setTick] = useState(0)
  const pic = useRef<Pic | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const cap = lastCapture()
  const sourceProtected = !src ? false : src.kind === 'capture' ? !!cap?.sourceProtected : isProtectedPath(src.path)
  const refused = src?.kind === 'file' && src.media === 'video' && isProtectedPath(src.path)
  const savedProject = ps.filePath
  const [exportFile, setExportFile] = useState<string | null>(initial.kind === 'export' ? initial.file : null)
  const [cover, setCover] = useState<string | null>(null)
  useEffect(() => {
    if (target.kind === 'project' && savedProject) void window.api.projectCover(savedProject).then(setCover)
  }, [target.kind, savedProject])

  // The capture is shown through a blob URL that goes when the dialog closes.
  const capUrl = useMemo(() => (src?.kind === 'capture' && cap ? URL.createObjectURL(new Blob([cap.png as BlobPart], { type: 'image/png' })) : null), [src, cap])
  useEffect(() => () => void (capUrl && URL.revokeObjectURL(capUrl)), [capUrl])
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closeThumbnailDialog()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const sizeOf = (el: Pic): [number, number] => (el instanceof HTMLVideoElement ? [el.videoWidth, el.videoHeight] : [el.naturalWidth, el.naturalHeight])
  const rectFor = (el: Pic): ReturnType<typeof cropRect> | null => {
    const [w, h] = sizeOf(el)
    if (!w || !h) return null
    return cropRect(w, h, { aspect: ASPECTS.find((x) => x.id === aspect)?.aspect ?? null, zoom, x: px, y: py })
  }
  const draw = (): void => {
    const el = pic.current
    const c = canvas.current
    const r = el && rectFor(el)
    if (!el || !c || !r) return
    const o = outputSize(r.sw, r.sh, 480)
    c.width = o.w
    c.height = o.h
    c.getContext('2d')!.drawImage(el, r.sx, r.sy, r.sw, r.sh, 0, 0, o.w, o.h)
  }
  useEffect(draw, [aspect, zoom, px, py, tick, src])

  const seek = (t: number): void => {
    setAt(t)
    const v = pic.current
    if (v instanceof HTMLVideoElement) v.currentTime = t
  }
  const fileUrl = src?.kind === 'file' ? mediaUrl(src.path) : null
  const setPic = (el: Pic | null): void => {
    pic.current = el
  }

  const choose = (path: string): void => {
    const media = kindOf(path)
    if (!media) return setMsg('That file is not a photo, GIF or video.')
    setMsg('')
    setAt(0)
    setDur(0)
    setSrc({ kind: 'file', path, media })
  }
  const pick = async (): Promise<void> => {
    const f = await window.api.pickPicture()
    if (f) choose(f)
  }

  const render = async (): Promise<Uint8Array | null> => {
    const el = pic.current
    const r = el && rectFor(el)
    if (!el || !r) return null
    const o = outputSize(r.sw, r.sh, 1280)
    const c = document.createElement('canvas')
    c.width = o.w
    c.height = o.h
    c.getContext('2d')!.drawImage(el, r.sx, r.sy, r.sw, r.sh, 0, 0, o.w, o.h)
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'))
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null
  }

  const apply = async (): Promise<void> => {
    setBusy(true)
    setMsg('')
    try {
      const png = await render()
      if (!png) throw new Error('There is no picture to use yet.')
      if (target.kind === 'items') {
        for (const f of target.files) {
          await window.api.setThumbnail(f, png, sourceProtected)
          refreshThumb(f)
        }
        setMsg(`Thumbnail set for ${target.files.length} item${target.files.length === 1 ? '' : 's'}.`)
      } else if (target.kind === 'project') {
        if (!savedProject) throw new Error('Save the project first: a cover belongs to the saved project file.')
        setCover(await window.api.setProjectCover(savedProject, png, sourceProtected))
        setMsg('Project cover set.')
      } else if (target.kind === 'export') {
        if (!exportFile) throw new Error('Choose the finished video first.')
        await window.api.embedCover(exportFile, png, sourceProtected)
        setMsg('Cover written into the file. Players and websites decide for themselves whether they show it.')
      } else {
        holdCapture(png, sourceProtected, 'A framed picture')
        setMsg('Kept. Use Thumbnail > Use captured preview frame on a Library item.')
      }
    } catch (e) {
      setMsg(errText(e))
    } finally {
      setBusy(false)
    }
  }
  const reset = async (): Promise<void> => {
    try {
      if (target.kind === 'items') {
        for (const f of target.files) {
          await window.api.resetThumbnail(f)
          refreshThumb(f)
        }
        setMsg('Back to the automatic thumbnail.')
      } else if (target.kind === 'project' && savedProject) {
        await window.api.resetProjectCover(savedProject)
        setCover(null)
        setMsg('Project cover removed.')
      }
    } catch (e) {
      setMsg(errText(e))
    }
  }
  const pickExport = async (): Promise<void> => {
    const f = await window.api.pickPicture()
    if (!f) return
    if (!canEmbedCover(f)) return setMsg('That file type can’t hold a cover. MP4, M4V, MOV and MKV can.')
    setExportFile(f)
    setMsg('')
  }

  const kind = target.kind
  const canApply = !!src && !refused && !busy && (kind !== 'export' || !!exportFile)
  return (
    <div className="modal-backdrop" onClick={closeThumbnailDialog}>
      <div className="modal thumb-dialog" role="dialog" aria-label="Choose a thumbnail or cover" onClick={(e) => e.stopPropagation()}>
        <h2>Choose a picture</h2>
        <div className="row">
          <label>
            Use it for{' '}
            <select
              value={kind}
              disabled={initial.kind === 'items'}
              onChange={(e) => setTarget(e.target.value === 'project' ? { kind: 'project' } : e.target.value === 'export' ? { kind: 'export', file: exportFile ?? '' } : { kind: 'choose' })}
            >
              {initial.kind === 'items' && <option value="items">{initial.files.length === 1 ? 'This Library item' : `${initial.files.length} Library items`}</option>}
              <option value="project">Project cover</option>
              <option value="export">Cover of a finished video</option>
              {initial.kind !== 'items' && <option value="choose">Keep it for a Library item</option>}
            </select>
          </label>
          {kind === 'export' && (
            <>
              <button onClick={() => void pickExport()}>Choose the video…</button>
              <span className="muted small" title={exportFile ?? ''}>{exportFile ? exportFile.split(/[\\/]/).pop() : 'none chosen'}</span>
            </>
          )}
        </div>
        {kind === 'project' && (
          <div className="muted small">
            {savedProject ? 'Stored beside the app settings, not inside the project file.' : 'Save the project first: a cover belongs to the saved project file.'}
            {cover && (
              <>
                {' '}A cover is set. <img src={cover.startsWith("data:") ? cover : mediaUrl(cover)} alt="Current project cover" style={{ height: 36, verticalAlign: 'middle', borderRadius: 3 }} />
              </>
            )}
          </div>
        )}
        <div className="row">
          <span className="muted small">Take it from</span>
          <button disabled={!cap} title={cap ? cap.label : 'Use the camera button under the preview, or Use panel as thumbnail on a panel, first.'} onClick={() => setSrc({ kind: 'capture' })}>
            Captured frame
          </button>
          <select
            aria-label="A project item"
            value=""
            onChange={(e) => {
              const m = ps.project.media.find((x) => x.id === e.target.value)
              if (m) choose(m.path)
            }}
          >
            <option value="">Project media…</option>
            {ps.project.media.slice(0, 300).map((m) => (
              <option key={m.id} value={m.id}>
                {m.title ?? m.name}
              </option>
            ))}
          </select>
          <button onClick={() => void pick()}>A file…</button>
        </div>
        {src?.kind === 'capture' && cap && (
          <div className="muted small">
            {cap.label}
            {cap.sourceProtected ? ' (from protected media: protected targets only)' : ''}
          </div>
        )}
        {src && (
          <div className="thumb-stage">
            {src.kind === 'capture' && capUrl && <img crossOrigin="anonymous" ref={setPic} src={capUrl} alt="" onLoad={() => setTick((n) => n + 1)} style={{ display: 'none' }} />}
            {src.kind === 'file' && src.media !== 'video' && fileUrl && <img crossOrigin="anonymous" ref={setPic} src={fileUrl} alt="" onLoad={() => setTick((n) => n + 1)} style={{ display: 'none' }} />}
            {src.kind === 'file' && src.media === 'video' && fileUrl && !refused && (
              <video
                ref={setPic}
                crossOrigin="anonymous"
                src={fileUrl}
                muted
                preload="auto"
                style={{ display: 'none' }}
                onLoadedMetadata={(e) => setDur(e.currentTarget.duration || 0)}
                onLoadedData={() => setTick((n) => n + 1)}
                onSeeked={() => setTick((n) => n + 1)}
              />
            )}
            {refused ? (
              <div className="warn-text small">A video in a protected folder can’t be sampled here. Pick a photo, or capture a frame from the preview.</div>
            ) : (
              <canvas ref={canvas} style={{ maxWidth: '100%', maxHeight: 280, background: '#000' /* design-check-allow: black video-frame backdrop, not a theme colour */ }} aria-label="Result" />
            )}
          </div>
        )}
        {src?.kind === 'file' && src.media === 'video' && !refused && (
          <label className="field">
            Frame at {at.toFixed(1)} s
            <input type="range" min={0} max={Math.max(0.1, dur)} step={0.1} value={at} onChange={(e) => seek(Number(e.target.value))} aria-label="Frame time" />
          </label>
        )}
        {src?.kind === 'file' && src.media === 'gif' && <div className="muted small">A GIF gives its first frame.</div>}
        {src && !refused && (
          <div className="thumb-crop">
            <label>
              Shape{' '}
              <select value={aspect} onChange={(e) => setAspect(e.target.value)}>
                {ASPECTS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Zoom <input type="range" min={1} max={MAX_CROP_ZOOM} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom" />
            </label>
            <label className="field">
              Left–right <input type="range" min={0} max={1} step={0.01} value={px} onChange={(e) => setPx(Number(e.target.value))} aria-label="Move left or right" />
            </label>
            <label className="field">
              Up–down <input type="range" min={0} max={1} step={0.01} value={py} onChange={(e) => setPy(Number(e.target.value))} aria-label="Move up or down" />
            </label>
          </div>
        )}
        <div className="muted small">This does not change the timeline or the file’s own picture. Pictures from protected media only go to protected items.</div>
        {msg && (
          <div className="small" role="status">
            {msg}
          </div>
        )}
        <div className="modal-actions">
          {(kind === 'items' || kind === 'project') && <button onClick={() => void reset()}>{kind === 'items' ? 'Reset to automatic' : 'Remove cover'}</button>}
          <button onClick={closeThumbnailDialog}>Close</button>
          <button className="primary" disabled={!canApply} onClick={() => void apply()}>
            Apply
          </button>
        </div>
      </div>
    </div>
  )
}
