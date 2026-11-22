import { useCallback, useEffect, useState } from 'react'
import { liveService } from '../../store/liveService'

export type FaceModelState = 'unknown' | 'installed' | 'missing' | 'busy'

const FACE_MODEL_PARTS = ['ort-web-1.22.0', 'yunet-2023mar']

/** Face-tracking model status and on-demand download for Live Studio (behaviour moved unchanged out of LiveWorkspace). */
export function useFaceModel(setError: (message: string) => void): { faceModel: FaceModelState; downloadFaceModel: () => void } {
  const [faceModel, setFaceModel] = useState<FaceModelState>('unknown')
  const refreshFaceModel = useCallback(() => {
    void liveService.modelsStatus().then((s) => {
      const parts = s.available ? s.models.filter((m) => m.id === 'yunet-2023mar' || m.id === 'ort-web-1.22.0') : []
      setFaceModel(parts.length === 2 && parts.every((m) => m.state === 'installed') ? 'installed' : 'missing')
    }).catch(() => setFaceModel('missing'))
  }, [])
  useEffect(() => refreshFaceModel(), [refreshFaceModel])
  const downloadFaceModel = (): void => {
    setFaceModel('busy')
    void (async () => {
      for (const id of FACE_MODEL_PARTS) {
        const r = await liveService.modelsDownload(id)
        if (!r.ok) { setError(r.cancelled ? 'Face model download cancelled.' : r.error); break }
      }
      refreshFaceModel()
    })()
  }
  return { faceModel, downloadFaceModel }
}
