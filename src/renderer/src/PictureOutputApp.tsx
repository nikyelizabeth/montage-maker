import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BRAND_NAME } from '../../shared/brand'
import { holdFrameOnMiss, type PictureOutputState } from '../../shared/pictureOutput'
import type { OverlayBurnIn } from '../../shared/pictureOutputOverlays'
import './styles.css'

/**
 * Full-screen picture output sink. Shows the frame index locked to the audio-master clock,
 * plus Phase 1a scoring overlays (TC/BBT/F+F, safe areas, marker streamers/punches, calibrator flash).
 * Program-frame blit lands when the shared preview/program path is wired.
 */
function PictureOutputApp(): React.JSX.Element {
  const [frame, setFrame] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [sample, setSample] = useState(0)
  const [overlay, setOverlay] = useState<OverlayBurnIn | null>(null)
  const beeped = useRef<number | null>(null)

  useEffect(() => {
    void window.api.pictureOutput.take().then((s: PictureOutputState | null) => {
      if (!s?.open) window.close()
      else if (s.frameIndex != null) setFrame(s.frameIndex)
    })
    const offClock = window.api.pictureOutput.onClock((c) => {
      setPlaying(c.playing)
      setSample(c.sample)
      setFrame((prev) => holdFrameOnMiss(c.frameIndex, prev))
      if (c.overlay) {
        setOverlay(c.overlay)
        if (c.overlay.flash && beeped.current !== c.frameIndex) {
          beeped.current = c.frameIndex
          try {
            const ctx = new AudioContext()
            const o = ctx.createOscillator()
            const g = ctx.createGain()
            o.frequency.value = 1000
            g.gain.value = 0.2
            o.connect(g)
            g.connect(ctx.destination)
            o.start()
            o.stop(ctx.currentTime + 0.05)
            void ctx.close()
          } catch {
            /* no audio context in some harnesses */
          }
        }
      }
    })
    const offConfig = window.api.pictureOutput.onConfig((s) => {
      if (s.frameIndex != null) setFrame(s.frameIndex)
    })
    return () => {
      offClock()
      offConfig()
    }
  }, [])

  const burn = [overlay?.timecode, overlay?.barsBeats, overlay?.feetFrames].filter(Boolean).join('  ·  ')

  return (
    <div
      className="picture-output"
      data-testid="picture-output-sink"
      style={{
        position: 'fixed',
        inset: 0,
        background: overlay?.flash ? '#fff' : '#000',
        color: overlay?.flash ? '#000' : '#e8e8e8',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'ui-monospace, Consolas, monospace',
        userSelect: 'none',
        cursor: 'none',
        overflow: 'hidden'
      }}
      title="Escape stops picture output"
    >
      {(overlay?.safe ?? []).map((box) => (
        <div
          key={box.kind}
          data-testid={`safe-${box.kind}`}
          aria-hidden
          style={{
            position: 'absolute',
            left: `${box.inset * 100}%`,
            top: `${box.inset * 100}%`,
            right: `${box.inset * 100}%`,
            bottom: `${box.inset * 100}%`,
            border: box.kind === 'action' ? '1px solid rgba(0,255,128,0.55)' : '1px solid rgba(255,200,0,0.55)',
            pointerEvents: 'none'
          }}
        />
      ))}
      {(overlay?.streamers ?? []).map((s) => (
        <div
          key={s.markerId}
          data-testid="streamer"
          aria-hidden
          style={{
            position: 'absolute',
            left: `${(1 - s.progress) * 50}%`,
            right: `${(1 - s.progress) * 50}%`,
            top: '42%',
            height: 6,
            background: 'rgba(255, 80, 80, 0.85)',
            pointerEvents: 'none'
          }}
          title={s.name}
        />
      ))}
      {(overlay?.punches ?? []).map((p) => (
        <div
          key={p.markerId}
          data-testid="punch"
          aria-hidden
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 48,
            height: 48,
            marginLeft: -24,
            marginTop: -24,
            borderRadius: '50%',
            border: '3px solid #fff',
            boxShadow: '0 0 0 2px rgba(255,80,80,0.9)',
            pointerEvents: 'none'
          }}
          title={p.name}
        />
      ))}
      <div style={{ fontSize: 'min(12vw, 96px)', fontWeight: 600, letterSpacing: '0.04em' }}>
        {frame == null ? '—' : `F ${frame}`}
      </div>
      {burn ? (
        <div data-testid="picture-burn-in" style={{ marginTop: 16, fontSize: 'min(3.5vw, 28px)', fontWeight: 500 }}>
          {burn}
        </div>
      ) : null}
      <div style={{ marginTop: 12, fontSize: 14, opacity: 0.7 }}>
        {playing ? 'Playing' : 'Stopped'} · sample {sample}
      </div>
      <div style={{ position: 'absolute', bottom: 16, opacity: 0.35, fontSize: 12 }}>
        Picture output · {BRAND_NAME}
      </div>
    </div>
  )
}

export function mountPictureOutput(): void {
  document.title = `Picture output · ${BRAND_NAME}`
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PictureOutputApp />
    </StrictMode>
  )
}
