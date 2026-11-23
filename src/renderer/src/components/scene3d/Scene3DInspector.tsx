import { useState } from 'react'
import type { LightKind, Scene3D } from '../../../../shared/scene3d/types'
import { Button, InspectorRow, Notice, Section, Select, Slider, Switch, TextField } from '../../ui'
import { addLight, hexToLinear, LIGHT_KINDS, linearToHex, materialLayers, removeLight, resetCamera, setDof, setFov, unsupportedNotes, withCamera, withLight, withLightPosition, withMaterial } from './sceneEdit'
import { Scene3DViewport } from './Scene3DViewport'

export interface Scene3DPanelProps {
  scene: Scene3D
  /** Seconds from the start of the 3D item (the frame the viewport shows). */
  time?: number
  locked?: boolean
  /** Store an edited scene (one undo step per `label`; `coalesce` groups a slider drag or an orbit). */
  onScene: (scene: Scene3D, label: string, coalesce: string) => void
  /** Opens the file picker for another model (Media › Add 3D model). */
  onAddModel: () => void
}

const f2 = (v: number): string => (Math.round(v * 100) / 100).toString()

/** Viewport plus Camera / Lights / Material / Model sections for a layer that carries a 3D scene. */
export function Scene3DPanel(p: Scene3DPanelProps): React.JSX.Element {
  return (
    <div className="scene3d-panel" data-testid="scene3d-panel">
      <Scene3DViewport scene={p.scene} time={p.time} locked={p.locked} onScene={p.onScene} />
      <Notice tone="neutral">This view is the working view. The main preview and export don't draw 3D layers yet.</Notice>
      <CameraSection {...p} />
      <LightsSection {...p} />
      <MaterialSection {...p} />
      <ModelSection {...p} />
    </div>
  )
}

function CameraSection({ scene, locked, onScene }: Scene3DPanelProps): React.JSX.Element {
  const c = scene.camera
  const dof = c.dof
  return (
    <Section title="3D camera">
      <Slider label="Field of view" value={c.fovDeg} min={5} max={170} step={1} reset={50} format={(v) => `${Math.round(v)}°`} disabled={locked || c.focalLengthMm != null} onChange={(v) => onScene(setFov(scene, v), '3D camera field of view', 'scene3d-fov')} />
      {c.focalLengthMm != null && <Notice tone="neutral">This scene sets a {f2(c.focalLengthMm)} mm focal length, which wins over the field of view.</Notice>}
      <Switch label="Depth of field" checked={!!dof} disabled={locked} onChange={(on) => onScene(setDof(scene, on ? { focusDistance: 4, fStop: 4 } : null), on ? 'Turn on 3D depth of field' : 'Turn off 3D depth of field', 'scene3d-dof')} />
      {dof && (
        <>
          <Slider label="Focus distance" value={dof.focusDistance} min={0.1} max={50} step={0.1} format={(v) => `${f2(v)} m`} disabled={locked} onChange={(v) => onScene(setDof(scene, { ...dof, focusDistance: v }), '3D focus distance', 'scene3d-focus')} />
          <Slider label="F-stop" value={dof.fStop} min={0.5} max={22} step={0.1} format={(v) => `f/${f2(v)}`} disabled={locked} onChange={(v) => onScene(setDof(scene, { ...dof, fStop: v }), '3D f-stop', 'scene3d-fstop')} />
        </>
      )}
      <Slider label="Near clip" value={c.near} min={0.01} max={5} step={0.01} format={(v) => `${f2(v)} m`} disabled={locked} onChange={(v) => onScene(withCamera(scene, { near: Math.min(v, c.far - 0.01) }), '3D near clip', 'scene3d-near')} />
      <Button kind="ghost" disabled={locked} onClick={() => onScene(resetCamera(scene), 'Reset 3D camera', 'scene3d-reset')} title="Back to the starting view: 4 m in front of the model">
        Reset camera
      </Button>
    </Section>
  )
}

function LightsSection({ scene, locked, onScene }: Scene3DPanelProps): React.JSX.Element {
  const [picked, setPicked] = useState<string | null>(null)
  const [full, setFull] = useState(false)
  const light = scene.lights.find((l) => l.id === picked) ?? scene.lights[0]
  const pos = light?.transform.position
  const lit = light && (light.kind === 'point' || light.kind === 'spot')
  return (
    <Section title="3D lights">
      {scene.lights.length === 0 && <Notice tone="neutral">No lights: surfaces draw only with their own glow. Add one below.</Notice>}
      {light && (
        <>
          <Select
            label="Light"
            value={light.id}
            options={scene.lights.map((l) => ({ value: l.id, label: `${l.id} (${LIGHT_KINDS.find((k) => k.value === l.kind)?.label ?? l.kind})` }))}
            onChange={setPicked}
          />
          <Select label="Type" value={light.kind} options={LIGHT_KINDS} disabled={locked} onChange={(k) => onScene(withLight(scene, light.id, { kind: k as LightKind }), '3D light type', `scene3d-lkind:${light.id}`)} />
          <Slider label="Intensity" value={light.intensity} min={0} max={100} step={0.1} format={f2} disabled={locked} onChange={(v) => onScene(withLight(scene, light.id, { intensity: v }), '3D light intensity', `scene3d-lint:${light.id}`)} />
          <LightColour key={light.id} value={light.color} disabled={locked} onChange={(color) => onScene(withLight(scene, light.id, { color }), '3D light colour', `scene3d-lcol:${light.id}`)} />
          {lit && pos && (
            <>
              {(['X', 'Y', 'Z'] as const).map((axis, i) => (
                <Slider key={axis} label={`Position ${axis}`} value={pos[i]} min={-20} max={20} step={0.1} format={(v) => `${f2(v)} m`} disabled={locked} onChange={(v) => onScene(withLightPosition(scene, light.id, i as 0 | 1 | 2, v), '3D light position', `scene3d-lpos${axis}:${light.id}`)} />
              ))}
            </>
          )}
          {light.kind !== 'ambient' && <Switch label="Casts shadows" checked={light.castShadow} disabled={locked} onChange={(on) => onScene(withLight(scene, light.id, { castShadow: on }), '3D light shadows', `scene3d-lshadow:${light.id}`)} />}
          <Button kind="ghost" disabled={locked} onClick={() => onScene(removeLight(scene, light.id), 'Remove 3D light', 'scene3d-lrm')}>
            Remove this light
          </Button>
        </>
      )}
      <Select label="Add a light" value="" options={[{ value: '', label: 'Choose a type…' }, ...LIGHT_KINDS]} disabled={locked} onChange={(k) => {
        if (!k) return
        const next = addLight(scene, k as LightKind)
        if (next) {
          setFull(false)
          setPicked(next.lights.at(-1)!.id)
          onScene(next, 'Add 3D light', 'scene3d-ladd')
        } else setFull(true)
      }} />
      {full && <Notice tone="warn">A 3D scene holds at most 16 lights.</Notice>}
    </Section>
  )
}

function LightColour({ value, disabled, onChange }: { value: readonly number[]; disabled?: boolean; onChange: (c: [number, number, number]) => void }): React.JSX.Element {
  const [text, setText] = useState(linearToHex(value))
  const bad = hexToLinear(text) == null
  return (
    <TextField
      label="Colour (hex)"
      value={text}
      disabled={disabled}
      error={bad ? 'Use a # and six hex digits' : undefined}
      onChange={(v) => {
        setText(v)
        const lin = hexToLinear(v)
        if (lin) onChange(lin)
      }}
    />
  )
}

const ALPHA: { value: 'opaque' | 'mask' | 'blend'; label: string }[] = [
  { value: 'opaque', label: 'Opaque' },
  { value: 'mask', label: 'Cut-out (mask)' },
  { value: 'blend', label: 'See-through (blend)' }
]

function MaterialSection({ scene, locked, onScene }: Scene3DPanelProps): React.JSX.Element | null {
  const parts = materialLayers(scene)
  const [picked, setPicked] = useState<string | null>(null)
  if (!parts.length) return null
  const id = parts.find((x) => x.id === picked)?.id ?? parts[0].id
  const layer = scene.layers.find((l) => l.id === id)!
  const m = layer.material
  const base = m?.baseColor ?? [0.8, 0.8, 0.8, 1]
  const notes = unsupportedNotes(scene)
  const edit = (patch: Parameters<typeof withMaterial>[2], label: string, key: string): void => onScene(withMaterial(scene, id, patch), label, `${key}:${id}`)
  return (
    <Section title="3D material" defaultOpen={false}>
      {parts.length > 1 && <Select label="Part" value={id} options={parts.map((x) => ({ value: x.id, label: x.name }))} onChange={setPicked} />}
      <BaseColour key={id} value={base} disabled={locked} onChange={(c) => edit({ baseColor: [c[0], c[1], c[2], base[3]] }, '3D base colour', 'scene3d-mcol')} />
      <Slider label="Metallic" value={m?.metallic ?? 0} min={0} max={1} step={0.01} format={f2} disabled={locked} onChange={(v) => edit({ metallic: v }, '3D metallic', 'scene3d-mmet')} />
      <Slider label="Roughness" value={m?.roughness ?? 0.5} min={0} max={1} step={0.01} format={f2} disabled={locked} onChange={(v) => edit({ roughness: v }, '3D roughness', 'scene3d-mrough')} />
      <Select label="Transparency" value={m?.alphaMode ?? 'opaque'} options={ALPHA} disabled={locked} onChange={(a) => edit({ alphaMode: a }, '3D transparency', 'scene3d-malpha')} />
      <InspectorRow label="Both sides">
        <Switch label="Draw both sides" hideLabel checked={m?.doubleSided ?? false} disabled={locked} onChange={(on) => edit({ doubleSided: on }, '3D double-sided', 'scene3d-mside')} />
      </InspectorRow>
      {notes.length > 0 && <Notice tone="neutral">Not drawn: {notes.join('; ')}</Notice>}
    </Section>
  )
}

function BaseColour({ value, disabled, onChange }: { value: readonly number[]; disabled?: boolean; onChange: (c: [number, number, number]) => void }): React.JSX.Element {
  const [text, setText] = useState(linearToHex(value))
  const bad = hexToLinear(text) == null
  return (
    <TextField
      label="Base colour (hex)"
      value={text}
      disabled={disabled}
      error={bad ? 'Use a # and six hex digits' : undefined}
      onChange={(v) => {
        setText(v)
        const lin = hexToLinear(v)
        if (lin) onChange(lin)
      }}
    />
  )
}

function ModelSection({ scene, locked, onAddModel }: Scene3DPanelProps): React.JSX.Element {
  const parts = scene.layers.filter((l) => l.meshId != null).length
  const tris = Object.values(scene.meshes).reduce((n, m) => n + Math.floor((m.indices?.length ?? m.positions.length / 3) / 3), 0)
  return (
    <Section title="3D model" defaultOpen={false}>
      <p className="muted small" data-testid="scene3d-model-summary">
        {parts} part{parts === 1 ? '' : 's'}, {tris.toLocaleString()} triangles.
      </p>
      <Button kind="secondary" disabled={locked} onClick={onAddModel}>
        Add another 3D model…
      </Button>
      <Notice tone="neutral">Supports .glb, .gltf and .obj. FBX, and models packed with Draco or meshopt compression, are not supported and are refused with a message.</Notice>
    </Section>
  )
}
