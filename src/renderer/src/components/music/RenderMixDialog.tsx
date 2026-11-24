import { useEffect, useMemo, useRef, useState } from 'react'
import { sectionRefs } from '../../../../shared/audioPlayback'
import { planDmeDelivery } from '../../../../shared/music/dmeDelivery'
import { EXPORT_SAMPLE_RATES, MAX_RENDER_COMMENT, MAX_RENDER_VARIANTS, MAX_RENDER_TITLE, MAX_TAIL_SECONDS, type RenderTagKey, MP3_KBPS, MP3_MAX_RATE, normalizeRenderTags, planStems, renderTagProblem, type ExportSampleRate, validateRenderRequest, type RenderBitDepth, type RenderContainer } from '../../../../shared/audioRender'
import { readMusic } from '../../../../shared/music/model'
import { musicRenderRefusal } from '../../../../shared/music/availability'
import { audioOnlySection } from '../../../../shared/music/instrumentScore'
import { DEFAULT_MIX_CHOICES, exportViewOf, goalCapabilities, mixAlsoFormats, mixRenderRequest, mixSummary, type ExportView, type MixChoices } from '../../../../shared/exportGoals'
import * as store from '../../store/project'
import { engineSectionNow } from '../../store/automationControl'
import { Button, Checkbox, Dialog, Popover, SegmentedControl, Select, TextField } from '../../ui'
import { ExportHelp, MusicNormal } from '../ExportNormal'

/**
 * File > Export > Mix as audio file… (DAW-B8, behind the `musicStudio` flag). Since 3511c it is the Music route of the
 * export window: Normal (Audio only / Stems / Mix goals) and Advanced (every control, as before) edit the same choices,
 * which become the same render request as before. Main asks for the file (save dialog), queues a job in the Jobs list and
 * the mix is made by the audio engine. Closing this dialog never affects a render that is already running.
 * Explanations live behind the "?" popover and in docs/help/music/export-wav.md.
 */
type Reply = { ok?: boolean; error?: string; cancelled?: boolean; id?: string; file?: string }

const FORMATS = [
  { value: 'wav16', label: 'WAV, 16-bit' },
  { value: 'wav24', label: 'WAV, 24-bit' },
  { value: 'wav32', label: 'WAV, 32-bit float' },
  { value: 'aiff16', label: 'AIFF, 16-bit' },
  { value: 'aiff24', label: 'AIFF, 24-bit' },
  { value: 'flac16', label: 'FLAC, 16-bit' },
  { value: 'flac24', label: 'FLAC, 24-bit' },
  { value: 'mp324', label: 'MP3' }
]

const MUSIC_SECTIONS: { id: 'audio' | 'range' | 'meta'; label: string }[] = [
  { id: 'audio', label: 'Audio' },
  { id: 'range', label: 'Range and parts' },
  { id: 'meta', label: 'Metadata' }
]

type TagField = { key: RenderTagKey; label: string; max: number; numeric?: boolean; short?: boolean }
/** Tag fields after the title, laid out in reading order (rows left to right, top to bottom): short fields share a row. */
const TAG_ROWS: TagField[][] = [
  [
    { key: 'artist', label: 'Artist', max: MAX_RENDER_TITLE },
    { key: 'album', label: 'Album', max: MAX_RENDER_TITLE }
  ],
  [
    { key: 'year', label: 'Year', max: 4, numeric: true, short: true },
    { key: 'track', label: 'Track number', max: 3, numeric: true, short: true },
    { key: 'isrc', label: 'ISRC', max: 15 }
  ],
  [{ key: 'genre', label: 'Genre', max: MAX_RENDER_TITLE }],
  [{ key: 'comment', label: 'Comment', max: MAX_RENDER_COMMENT }]
]
const TAG_ORDER: RenderTagKey[] = TAG_ROWS.flat().map((f) => f.key)

/** The shared contract's message for one typed tag (normalized the same way as the request), or null when it is empty or fine. */
function tagError(k: RenderTagKey, raw: string | undefined): string | null {
  const v = normalizeRenderTags({ [k]: raw ?? '' })[k]
  return v ? renderTagProblem(k, v) : null
}

export function RenderMixDialog({
  onClose,
  onNotice,
  exportView,
  onExportView,
  quick = false
}: {
  onClose: () => void
  onNotice: (m: string) => void
  /** Saved app-settings `exportView` (shared with the video export window). */
  exportView?: unknown
  onExportView?: (v: ExportView) => void
  quick?: boolean
}): React.JSX.Element {
  const [c, setC] = useState<MixChoices>(DEFAULT_MIX_CHOICES)
  const set = (patch: Partial<MixChoices>): void => setC((x) => ({ ...x, ...patch }))
  const { stems, container, bits, dither, kbps, title, tags, withMaster, range, tail } = c
  // Extra formats that will really be rendered (the main format and unknown keys drop out).
  const also = mixAlsoFormats(c)
  const pick = (v: string): void => {
    const m = /^(wav|aiff|flac|mp3)_?(\d+)$/.exec(v)
    if (!m) return
    const next = m[1] as RenderContainer
    // MP3 has no rate above 48 kHz: fall back to the project rate rather than leave an invalid choice selected.
    set({ container: next, bits: Number(m[2]) as RenderBitDepth, ...(next === 'mp3' && c.rate !== 'project' && c.rate > MP3_MAX_RATE ? { rate: 'project' as const } : {}) })
  }
  const [view, setViewState] = useState<ExportView>(() => exportViewOf(exportView, quick))
  const setView = (v: ExportView): void => {
    setViewState(v)
    onExportView?.(v)
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Tag errors show once a field was left (blur) or Render was pressed, then follow the typing until fixed.
  const [shownTags, setShownTags] = useState<ReadonlySet<RenderTagKey>>(new Set())
  const showTag = (k: RenderTagKey): void => setShownTags((s) => (s.has(k) ? s : new Set(s).add(k)))
  const formRef = useRef<HTMLDivElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)
  // The form scrolls inside the dialog; a new engine/limitation error would otherwise land below the visible area.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'nearest' })
  }, [error])
  const read =readMusic(store.getState().project.music)
  const music = read.status === 'ok' ? read.section : null
  // MIDI/instrument tracks are made by the instrument path (Main rebuilds the same audio-only view); only what is still unsupported is refused.
  const limitation = music ? musicRenderRefusal(audioOnlySection(music)) : null
  const refusal = !music ? 'This project has no music to render.' : limitation
  const hasLoop = !!music?.loop && music.loop.end > music.loop.start
  const caps = useMemo(() => goalCapabilities([], false, { audioRender: !refusal }), [refusal])
  // Same plan main uses for the stem files (read-only): tracks or groups, + 1 for the full mix when ticked.
  const stemCount = music && stems !== 'mix' ? planStems(music, 'Mix', 'wav', { mode: stems, includeMaster: withMaster }).length * (1 + also.length) : null

  // POST-delivery-wiring: a DME delivery names what is missing before the job starts (the manifest is written by main after the stems).
  const dme = music && stems === 'dme' ? planDmeDelivery(music, 'Mix', 'wav', { includeMaster: withMaster }) : null

  const start = async (): Promise<void> => {
    if (!music) return setError('This project has no music to render.')
    if (limitation) return setError(limitation)
    const badTag = TAG_ORDER.find((k) => tagError(k, tags[k]))
    if (badTag) {
      // Inline error on the field itself (Advanced view, where the fields live); no job starts.
      setError('')
      setShownTags(new Set(TAG_ORDER.filter((k) => tagError(k, tags[k]))))
      // Tags are only edited in Advanced; show it for this dialog without changing the saved view preference.
      if (view !== 'advanced') setViewState('advanced')
      requestAnimationFrame(() => {
        const input = formRef.current?.querySelector<HTMLInputElement>(`[data-testid="render-tag-${badTag}"]`)
        input?.focus()
        input?.scrollIntoView({ block: 'center' })
      })
      return
    }
    const request = mixRenderRequest(c)
    const v = validateRenderRequest(request)
    if (!v.ok) return setError(v.error === 'bad tail length' ? `The tail must be between 0 and ${MAX_TAIL_SECONDS} seconds.` : v.error)
    setBusy(true)
    setError('')
    // DAW-E7d: strips in automation mode Off render without their lanes, as they play
    const played = engineSectionNow(music)
    const reply = (await window.api.audio.render.start(played, sectionRefs(played), request)) as Reply | undefined
    setBusy(false)
    if (reply?.cancelled) return
    if (!reply || reply.ok === false) return setError(reply?.error ?? 'The audio engine did not answer.')
    onNotice(stems === 'mix' ? 'Rendering the mix. Follow it in Activity (or Jobs); you can keep working.' : 'Rendering the stems one after the other. Follow them in Activity (or Jobs); you can keep working.')
    onClose()
  }

  return (
    <Dialog
      title="Mix as audio file"
      dismissible={!busy}
      onClose={onClose}
      width={900}
      className="export-window export-window-music"
      headExtra={
        <>
          <SegmentedControl<ExportView>
            label="Export view"
            className="export-view-switch"
            value={view}
            onChange={setView}
            items={[
              { id: 'normal', label: 'Normal', testId: 'export-view-normal' },
              { id: 'advanced', label: 'Advanced', testId: 'export-view-advanced' }
            ]}
          />
          <ExportHelp />
        </>
      }
      actions={
        <>
          {/* Footer line and Normal summary come from the same choices (SIGNOFF note b). */}
          <span className="export-foot-summary muted" data-testid="render-foot-summary">
            {mixSummary(c)}
          </span>
          {/* Same order as the Video footer: Cancel, then the primary rightmost (3511c1a decision 5). */}
          <Button disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button kind="primary" autoFocus disabled={busy || !music || !!limitation} onClick={() => void start()} data-testid="render-start">
            {stems === 'mix' ? 'Choose file and render…' : 'Choose folder and render…'}
          </Button>
        </>
      }
    >
      <div ref={formRef} data-testid="render-mix-dialog" className="render-mix-form export-dialog">
        {limitation && view === 'advanced' && <p className="warn" role="alert" data-testid="render-feature-notice">{limitation}</p>}
        {view === 'normal' && <MusicNormal choices={c} onChoices={setC} caps={caps} refusal={refusal} hasLoop={hasLoop} />}
        {view === 'advanced' && (
          <div className="export-adv-music">
            {/* Music has three short groups (spec §3: Audio, Range, Metadata; After export and Presets have no Music
                implementation yet), shown together so every mix control stays one view away. */}
            <section aria-label={MUSIC_SECTIONS[0].label}>
              {/* Codex decision (FIX-R12b-dither-src-review): one "?" per scope — header ExportHelp covers
                  Normal/Advanced; this "?" sits on the Audio heading for mix-specific notes (not a lone row). */}
              <div className="render-mix-section-head">
                <h3>{MUSIC_SECTIONS[0].label}</h3>
                <Popover label="About Mix as audio file" trigger={<span aria-hidden="true">?</span>}>
                  <div className="render-mix-help" data-testid="render-help">
                    <p>The mix is made by the audio engine, the same way it plays. FLAC and MP3 are encoded by the bundled FFmpeg. It runs as a job; video exports are not affected.</p>
                    <p>Protected projects and encrypted profiles save the file encrypted (.mmenc). No unencrypted audio copy is written.</p>
                    <p>Stems keep each track’s sends and effects. Muted, empty and (when some tracks are soloed) unsoloed tracks are skipped.</p>
                    <p>Tags: WAV keeps all but ISRC; AIFF keeps title, artist and comment (plain letters only); FLAC and MP3 keep all of them. Empty fields are not written.</p>
                    <p>Another sample rate or mono is converted after the mix (high-quality resampling), then dither is added last. When reducing to 16-bit, dither is TPDF at ±1 step. MP3 goes up to 48 kHz.</p>
                  </div>
                </Popover>
              </div>
              {(
                <>
                  <div className="render-mix-row">
                    <Select
                      label="Export as"
                      value={stems}
                      onChange={(v) => set({ stems: v })}
                      testId="render-stems"
                      options={[
                        { value: 'mix', label: 'One mix file' },
                        { value: 'tracks', label: 'Stems: one file per track' },
                        { value: 'groups', label: 'Stems: one file per folder or group' },
                        { value: 'dme', label: 'Stems: dialogue, music and effects' }
                      ]}
                    />
                    {stemCount !== null && (
                      <span className="render-mix-count" data-testid="render-stem-count" title="Muted, empty and (when some tracks are soloed) unsoloed tracks are skipped">
                        {stemCount === 0 ? 'Nothing audible' : `${stemCount} ${stemCount === 1 ? 'file' : 'files'}`}
                      </span>
                    )}
                  </div>
                  {dme && (dme.problems.length > 0 || dme.notes.length > 0) && (
                    <ul className="render-mix-dme" aria-label="Delivery checks" data-testid="render-dme-notes">
                      {dme.problems.map((p) => <li key={p} className="warn" role="alert">{p}</li>)}
                      {dme.notes.map((n) => <li key={n} className="muted">{n}</li>)}
                    </ul>
                  )}
                  {dme && dme.problems.length === 0 && <p className="muted" data-testid="render-dme-manifest">A manifest ({dme.manifestFile}) with each file's size and checksum is saved next to the stems.</p>}
                  <Select label="Format" value={`${container}${bits}`} onChange={pick} testId="render-bits" options={FORMATS} />
                  <fieldset className="render-mix-also" data-testid="render-also">
                    <legend className="ui-label">Also save as (up to {MAX_RENDER_VARIANTS})</legend>
                    {FORMATS.filter((f) => f.value !== `${container}${bits}`).map((f) => {
                      const on = also.includes(f.value)
                      const mp3High = f.value === 'mp324' && c.rate !== 'project' && c.rate > MP3_MAX_RATE
                      const capped = also.length >= MAX_RENDER_VARIANTS
                      const why = on ? undefined : mp3High ? 'MP3 is written at 48 kHz or lower.' : capped ? `Up to ${MAX_RENDER_VARIANTS} extra formats. Untick one to choose another.` : undefined
                      return (
                        <Checkbox
                          key={f.value}
                          label={mp3High ? `${f.label} (48 kHz or lower)` : f.label}
                          checked={on}
                          disabled={!on && (mp3High || capped)}
                          title={why}
                          onChange={(v) => set({ also: v ? [...also, f.value] : (c.also ?? []).filter((x) => x !== f.value) })}
                          testId={`render-also-${f.value}`}
                        />
                      )
                    })}
                  </fieldset>
                  {(container === 'mp3' || also.includes('mp324')) && (
                    <Select label="MP3 quality" value={String(kbps)} onChange={(v) => set({ kbps: Number(v) })} testId="render-kbps" options={MP3_KBPS.map((k) => ({ value: String(k), label: `${k} kbps` }))} />
                  )}
                  {stems !== 'mix' && <Checkbox label="Also save the full mix (Master)" checked={withMaster} onChange={(v) => set({ withMaster: v })} testId="render-stems-master" />}
                  {((bits === 16 && container !== 'mp3') || also.some((k) => k.endsWith('16'))) && (
                    <Checkbox label="Add dither when reducing to 16-bit" checked={dither} onChange={(v) => set({ dither: v })} testId="render-dither" />
                  )}
                  <Select
                    label="Sample rate"
                    value={String(c.rate)}
                    onChange={(v) => {
                      const rate = v === 'project' ? 'project' : (Number(v) as ExportSampleRate)
                      // MP3 has no rate above 48 kHz: an extra MP3 is dropped rather than left to fail at Render.
                      set({ rate, ...(rate !== 'project' && rate > MP3_MAX_RATE ? { also: (c.also ?? []).filter((x) => x !== 'mp324') } : {}) })
                    }}
                    testId="render-sample-rate"
                    options={[
                      { value: 'project', label: music ? `${music.sampleRate / 1000} kHz (project)` : 'Project rate' },
                      ...EXPORT_SAMPLE_RATES.filter((r) => r !== music?.sampleRate).map((r) => {
                        const mp3Blocked = container === 'mp3' && r > MP3_MAX_RATE
                        return {
                          value: String(r),
                          label: mp3Blocked ? `${r / 1000} kHz (WAV/FLAC only)` : `${r / 1000} kHz`,
                          disabled: mp3Blocked
                        }
                      })
                    ]}
                  />
                  <Select
                    label="Channels"
                    value={c.mono ? 'mono' : 'stereo'}
                    onChange={(v) => set({ mono: v === 'mono' })}
                    testId="render-channels"
                    options={[
                      { value: 'stereo', label: 'Stereo' },
                      { value: 'mono', label: 'Mono (left and right averaged)' }
                    ]}
                  />
                </>
              )}
            </section>
            <section aria-label={MUSIC_SECTIONS[1].label}>
              <h3>{MUSIC_SECTIONS[1].label}</h3>
              {(
                <>
                  <Select
                    label="What to render"
                    value={range}
                    onChange={(v) => set({ range: v })}
                    testId="render-range"
                    options={[
                      { value: 'all', label: 'The whole arrangement' },
                      { value: 'loop', label: `The loop range${hasLoop ? '' : ' (set one first)'}`, disabled: !hasLoop }
                    ]}
                  />
                  {range === 'all' && (
                    <TextField label="Tail after the last clip (seconds)" type="number" min={0} max={MAX_TAIL_SECONDS} step={0.5} value={tail} onChange={(v) => set({ tail: v })} data-testid="render-tail" />
                  )}
                </>
              )}
            </section>
            <section aria-label={MUSIC_SECTIONS[2].label}>
              <h3>{MUSIC_SECTIONS[2].label}</h3>
                <TextField
                  label={stems === 'mix' ? 'Title tag (optional)' : 'Title tag (optional, same for every stem)'}
                  type="text"
                  maxLength={MAX_RENDER_TITLE}
                  value={title}
                  onChange={(v) => set({ title: v })}
                  data-testid="render-title"
                />
                {TAG_ROWS.map((row) => {
                  const fields = row.map((f) => (
                    <TextField
                      key={f.key}
                      label={f.label}
                      type="text"
                      className={f.short ? 'render-mix-short' : undefined}
                      inputMode={f.numeric ? 'numeric' : undefined}
                      maxLength={f.max}
                      value={tags[f.key] ?? ''}
                      onChange={(v) => set({ tags: { ...tags, [f.key]: v } })}
                      onBlur={() => showTag(f.key)}
                      error={shownTags.has(f.key) ? (tagError(f.key, tags[f.key]) ?? undefined) : undefined}
                      data-testid={`render-tag-${f.key}`}
                    />
                  ))
                  return row.length > 1 ? (
                    <div key={row[0].key} className="render-mix-row render-mix-tags">
                      {fields}
                    </div>
                  ) : (
                    fields
                  )
                })}
            </section>
          </div>
        )}
        <span className="sr-only" aria-live="polite" data-testid="render-start-live">
          {stems === 'mix' ? 'Render button: Choose file and render' : 'Render button: Choose folder and render'}
        </span>
        {error && (
          <div ref={errorRef} className="render-mix-error ui-tone-error" role="alert" data-testid="render-error">
            {error}
          </div>
        )}
      </div>
    </Dialog>
  )
}
