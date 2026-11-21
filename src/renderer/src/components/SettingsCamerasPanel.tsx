import { useCallback, useEffect, useRef, useState } from 'react'
import { Button, Notice, Select } from '../ui'
import { CaptureProfilesPanel } from './CaptureProfilesPanel'
import { CaptureRecordPanel } from './CaptureRecordPanel'

export type CameraDevice = { deviceId: string; label: string }

interface Props {
  onSummary?: (summary: string, done: boolean) => void
}

/**
 * Cameras & capture: real devices only via `navigator.mediaDevices.enumerateDevices`.
 * No fake rows. Preview uses getUserMedia on the selected device when the user asks.
 */
export function SettingsCamerasPanel({ onSummary }: Props): React.JSX.Element {
  const [devices, setDevices] = useState<CameraDevice[] | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stopPreview = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setPreviewing(false)
  }, [])

  const refresh = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.enumerateDevices) {
      setDevices([])
      setError('This computer cannot list cameras from the app.')
      onSummary?.('no camera API', false)
      return
    }
    try {
      // A short permission probe so labels are not empty "Camera 1" stubs when possible.
      try {
        const probe = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        probe.getTracks().forEach((t) => t.stop())
      } catch {
        /* permission denied — still list devices; labels may be blank */
      }
      const all = await navigator.mediaDevices.enumerateDevices()
      const cams = all
        .filter((d) => d.kind === 'videoinput')
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label.trim() || `Camera ${i + 1}`
        }))
      setDevices(cams)
      if (cams[0] && !selected) setSelected(cams[0].deviceId)
      onSummary?.(cams.length ? `${cams.length} camera${cams.length === 1 ? '' : 's'} found` : 'no cameras found', cams.length > 0)
    } catch (e) {
      setDevices([])
      setError(e instanceof Error ? e.message : 'Could not list cameras.')
      onSummary?.('camera list failed', false)
    }
  }, [onSummary, selected])

  useEffect(() => {
    void refresh()
    return () => stopPreview()
  }, [refresh, stopPreview])

  const startPreview = async (): Promise<void> => {
    if (!selected) return
    setError('')
    stopPreview()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { deviceId: { exact: selected } }
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => undefined)
      }
      setPreviewing(true)
      const name = devices?.find((d) => d.deviceId === selected)?.label ?? 'camera'
      onSummary?.(`previewing ${name}`, true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the camera.')
      onSummary?.('preview failed', false)
    }
  }

  return (
    <div className="settings-cameras" data-setting="camera-list" data-testid="settings-cameras">
      <p className="hint">Only devices reported by this computer are listed. Nothing is invented.</p>
      {error ? <Notice tone="warn">{error}</Notice> : null}
      {devices === null ? (
        <p className="muted">Looking for cameras…</p>
      ) : devices.length === 0 ? (
        <p className="muted" role="status">
          No cameras or capture cards were found.
        </p>
      ) : (
        <Select
          label="Camera"
          value={selected}
          options={devices.map((d) => ({ value: d.deviceId, label: d.label }))}
          onChange={(v) => {
            stopPreview()
            setSelected(v)
          }}
        />
      )}
      <div className="row wrap" style={{ gap: 8 }}>
        <Button type="button" onClick={() => void refresh()}>
          Refresh list
        </Button>
        <Button type="button" kind="primary" disabled={!selected || devices === null || devices.length === 0} onClick={() => void startPreview()}>
          Preview
        </Button>
        {previewing ? (
          <Button type="button" onClick={stopPreview}>
            Stop preview
          </Button>
        ) : null}
      </div>
      {!previewing ? <p className="muted" data-testid="camera-preview-placeholder">Press Preview to start the camera</p> : null}
      <video aria-label="Camera preview" ref={videoRef} className="settings-camera-preview" playsInline muted data-testid="settings-camera-preview" />
      <CaptureProfilesPanel />
      <CaptureRecordPanel />
    </div>
  )
}
