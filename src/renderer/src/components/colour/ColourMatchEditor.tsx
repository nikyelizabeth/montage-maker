/**
 * COLOUR-C3 + LAY-shot-match: match selected clip(s) to a reference, or match other
 * panels in the scene to the selection (compositing). Lab mean/std → editable GradeSpec.
 * Samples Library thumbnails locally; one undo via clip.matchColour oplayer batch.
 */
import { useMemo, useState } from 'react'
import type { ClipRef } from '../../../../shared/montage/edit'
import { locate, refKey } from '../../../../shared/montage/edit'
import type { ClipInstance } from '../../../../shared/montage/model'
import type { MediaItem, Project } from '../../../../shared/types'
import {
  labStatsFromRgba8,
  type LabChannelStats,
  type MatchFrame
} from '../../../../shared/colour/colourMatch'
import {
  buildShotMatchOps,
  otherPanelLeadClipRefs,
  SHOT_MATCH_BATCH_LABEL
} from '../../../../shared/colour/shotMatch'
import { Button } from '../../ui/Button'
import { Select, Slider } from '../../ui/Fields'
import { InfoTip } from '../InfoTip'
import { applyProjectOps } from '../../store/ops'
import { OPS_VERSION } from '../../../../shared/oplayer/types'
import { fetchThumbnail } from '../../store/thumbPreview'
import { useProjectState } from '../../store/project'

const SAMPLE_MAX = 160

async function frameFromPath(path: string): Promise<MatchFrame | null> {
  const url = await fetchThumbnail(path)
  if (!url) return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const bmp = await createImageBitmap(await res.blob(), { imageOrientation: 'from-image' })
    const scale = Math.min(1, SAMPLE_MAX / Math.max(bmp.width, bmp.height))
    const w = Math.max(1, Math.round(bmp.width * scale))
    const h = Math.max(1, Math.round(bmp.height * scale))
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })
    if (!g) {
      bmp.close()
      return null
    }
    g.drawImage(bmp, 0, 0, w, h)
    bmp.close()
    const img = g.getImageData(0, 0, w, h)
    return { width: w, height: h, data: img.data }
  } catch {
    return null
  }
}

function mediaOf(project: Project, clip: ClipInstance): MediaItem | undefined {
  return clip.sourceId ? project.media.find((m) => m.id === clip.sourceId) : undefined
}

function sceneClipOptions(
  project: Project,
  exclude: Set<string>
): { value: string; label: string; ref: ClipRef }[] {
  const out: { value: string; label: string; ref: ClipRef }[] = []
  for (const s of project.arrangement.scenes) {
    for (const p of s.panels) {
      if (p.mirrorOf !== null) continue
      for (const c of p.clips) {
        if (!c.sourceId) continue
        const ref: ClipRef = { scene: s.id, panel: p.id, clip: c.id }
        const k = refKey(ref)
        if (exclude.has(k)) continue
        const item = mediaOf(project, c)
        const title = item?.name || c.title || c.id
        out.push({ value: k, label: `${s.name || 'Scene'} · ${title}`, ref })
      }
    }
  }
  return out
}

export function ColourMatchEditor({
  targets,
  targetRefs
}: {
  targets: ClipInstance[]
  targetRefs: ClipRef[]
}): React.JSX.Element {
  const { project } = useProjectState()
  const [strength, setStrength] = useState(100)
  const [refKeySel, setRefKeySel] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  const exclude = useMemo(() => new Set(targetRefs.map(refKey)), [targetRefs])
  const options = useMemo(() => sceneClipOptions(project, exclude), [project, exclude])
  const effectiveRefKey = refKeySel || options[0]?.value || ''

  const runMatch = async (mode: 'reference' | 'scene' | 'others'): Promise<void> => {
    if (busy) return
    setBusy(true)
    setNote(null)
    try {
      if (!targetRefs.length || !targets.length) {
        setNote('Select a clip to match.')
        return
      }
      if (strength <= 0) {
        setNote('Strength is 0% — nothing changed.')
        return
      }

      // LAY-shot-match: selection is the look reference; other panels in the scene become targets.
      if (mode === 'others') {
        const focus = targetRefs[0]!
        const targetsOther = otherPanelLeadClipRefs(project.arrangement, focus)
        if (!targetsOther.length) {
          setNote('Need another panel in this scene to match.')
          return
        }
        const refLocated = locate(project.arrangement, focus)
        const refItem = refLocated ? mediaOf(project, refLocated.clip) : undefined
        if (!refItem?.path) {
          setNote('Reference media is missing.')
          return
        }
        const refFrame = await frameFromPath(refItem.path)
        if (!refFrame) {
          setNote('Could not sample the reference picture.')
          return
        }
        const refStats = labStatsFromRgba8(refFrame, 2)
        if (refStats.n < 1) {
          setNote('Reference sample was empty.')
          return
        }
        const pairs: { target: ClipRef; source: LabChannelStats; reference: LabChannelStats }[] = []
        for (const r of targetsOther) {
          const l = locate(project.arrangement, r)
          if (!l) continue
          const item = mediaOf(project, l.clip)
          if (!item?.path) continue
          const frame = await frameFromPath(item.path)
          if (!frame) continue
          const src = labStatsFromRgba8(frame, 2)
          if (src.n < 1) continue
          pairs.push({ target: r, source: src, reference: refStats })
        }
        const ops = buildShotMatchOps(pairs, strength)
        if (!ops.length) {
          setNote('Could not sample the other panel clip(s).')
          return
        }
        const result = applyProjectOps({ v: OPS_VERSION, label: SHOT_MATCH_BATCH_LABEL, ops }, 'user')
        if (!result.ok) {
          setNote(result.error || 'Match failed.')
          return
        }
        setNote(
          `Matched ${ops.length} other panel${ops.length === 1 ? '' : 's'} to this look at ${strength}%. Undo restores the previous grade.`
        )
        return
      }

      let ref: ClipRef | null = null
      if (mode === 'reference') {
        const opt = options.find((o) => o.value === effectiveRefKey)
        if (!opt) {
          setNote('Choose a reference clip first.')
          return
        }
        ref = opt.ref
      } else {
        // Scene: first clip of the first other panel in the same scene as the primary target.
        const focus = targetRefs[0]!
        const scene = project.arrangement.scenes.find((s) => s.id === focus.scene)
        if (!scene) {
          setNote('That scene is gone.')
          return
        }
        for (const p of scene.panels) {
          if (p.mirrorOf !== null || p.id === focus.panel) continue
          const c = p.clips.find((x) => x.sourceId)
          if (c) {
            ref = { scene: scene.id, panel: p.id, clip: c.id }
            break
          }
        }
        if (!ref) {
          setNote('Need another panel in this scene as the reference.')
          return
        }
      }

      const refLocated = locate(project.arrangement, ref)
      const refClip = refLocated?.clip
      const refItem = refClip ? mediaOf(project, refClip) : undefined
      if (!refItem?.path) {
        setNote('Reference media is missing.')
        return
      }
      const refFrame = await frameFromPath(refItem.path)
      if (!refFrame) {
        setNote('Could not sample the reference picture.')
        return
      }
      const refStats = labStatsFromRgba8(refFrame, 2)
      if (refStats.n < 1) {
        setNote('Reference sample was empty.')
        return
      }

      const pairs: { target: ClipRef; source: LabChannelStats; reference: LabChannelStats }[] = []
      for (const r of targetRefs) {
        const l = locate(project.arrangement, r)
        if (!l) continue
        const item = mediaOf(project, l.clip)
        if (!item?.path) continue
        const frame = await frameFromPath(item.path)
        if (!frame) continue
        const src: LabChannelStats = labStatsFromRgba8(frame, 2)
        if (src.n < 1) continue
        pairs.push({ target: r, source: src, reference: refStats })
      }
      const ops = buildShotMatchOps(pairs, strength)
      if (!ops.length) {
        setNote('Could not sample the selected clip(s).')
        return
      }
      const result = applyProjectOps({ v: OPS_VERSION, label: 'Match colour', ops }, 'user')
      if (!result.ok) {
        setNote(result.error || 'Match failed.')
        return
      }
      setNote(`Matched ${ops.length} clip${ops.length === 1 ? '' : 's'} at ${strength}%. Undo restores the previous grade.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="inspector-fieldset"
      data-testid="clip-colour-match"
      data-shot-match="1"
      style={{ marginTop: 12 }}
    >
      <div className="row gap" style={{ alignItems: 'center' }}>
        <span className="muted small">Match colour / shot match</span>
        <InfoTip topic="match colour">
          Match the selected clip to a reference, or match other panels in this scene to the
          selection (shot match for multi-panel compositing). Uses Lab colour statistics and writes
          editable grade controls (not a baked look). Strength 0% does nothing. Help: Shot matching.
        </InfoTip>
      </div>
      <Select
        label="Reference clip"
        testId="clip-colour-match-ref"
        value={effectiveRefKey}
        onChange={(v) => setRefKeySel(v)}
        options={
          options.length
            ? options.map((o) => ({ value: o.value, label: o.label }))
            : [{ value: '', label: 'No other clips in project' }]
        }
        disabled={!options.length || busy}
      />
      <div data-testid="clip-colour-match-strength">
        <Slider
          label="Strength"
          min={0}
          max={100}
          step={1}
          value={strength}
          disabled={busy}
          format={(v) => `${v}%`}
          onChange={setStrength}
        />
      </div>
      <div className="row gap" style={{ flexWrap: 'wrap' }}>
        <Button
          type="button"
          data-testid="clip-colour-match-run"
          disabled={busy || !options.length}
          onClick={() => void runMatch('reference')}
        >
          {busy ? 'Matching…' : 'Match to reference'}
        </Button>
        <Button
          type="button"
          data-testid="clip-colour-match-scene"
          disabled={busy}
          title="Use the first clip of another panel in this scene as the reference; match the selection"
          onClick={() => void runMatch('scene')}
        >
          Match scene panels
        </Button>
        <Button
          type="button"
          data-testid="clip-shot-match-others"
          disabled={busy}
          title="Keep this clip’s look; match the lead clip of every other panel in the scene to it"
          onClick={() => void runMatch('others')}
        >
          Match others to this
        </Button>
      </div>
      {note ? (
        <p className="muted small" data-testid="clip-colour-match-note">
          {note}
        </p>
      ) : null}
    </div>
  )
}
