import { useEffect, useRef, useState } from 'react'
import { Button, Dialog, Select, TextField } from '../../ui'
import { t } from '../../store/i18n'
import { SAMPLE_RATES } from '../../../../shared/music/timebase'
import { availableTemplates, DEFAULT_TEMPLATE, MAX_BPM, MIN_BPM, normalizeStarterOptions, STARTER_DEFAULTS, type StarterOptions } from '../../../../shared/music/starter'

/**
 * The small first-run sheet of "New Music Project" (DAW-B6). Everything is prefilled, so one click on Create accepts the defaults;
 * Escape or Cancel leaves without creating anything. `sampleRate` is the one saved in the audio device setup, if there is one.
 */
export function NewMusicDialog(p: { sampleRate?: number; onCreate: (o: StarterOptions) => void; onCancel: () => void }): React.JSX.Element {
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE)
  const [bpm, setBpm] = useState(String(STARTER_DEFAULTS.bpm))
  const [num, setNum] = useState(String(STARTER_DEFAULTS.num))
  const [den, setDen] = useState(String(STARTER_DEFAULTS.den))
  const [rate, setRate] = useState(p.sampleRate ?? STARTER_DEFAULTS.sampleRate)
  const create = useRef<HTMLButtonElement>(null)
  useEffect(() => create.current?.focus(), [])
  const accept = (): void => p.onCreate(normalizeStarterOptions({ template, bpm: Number(bpm), num: Number(num), den: Number(den), sampleRate: rate }))
  return (
    <Dialog
      title={t('newMusic.title')}
      onClose={p.onCancel}
      width={480}
      actions={
        <>
          <Button onClick={p.onCancel}>{t('common.cancel')}</Button>
          <Button kind="primary" ref={create} onClick={accept} data-testid="nm-create">
            {t('common.create')}
          </Button>
        </>
      }
    >
      <div data-testid="new-music-sheet">
        <p className="muted">{t('newMusic.intro')}</p>
        <Select
          label={t('newMusic.startFrom')}
          testId="nm-template"
          value={template}
          options={availableTemplates().map((tmpl) => ({ value: tmpl.id, label: tmpl.label }))}
          onChange={setTemplate}
        />
        <TextField
          label={t('newMusic.tempo')}
          type="number"
          min={MIN_BPM}
          max={MAX_BPM}
          value={bpm}
          onChange={setBpm}
          data-testid="nm-bpm"
        />
        <div className="field" role="group" aria-label={t('newMusic.timeSignature')}>
          <TextField
            label={t('newMusic.beatsPerBar')}
            type="number"
            min={1}
            max={32}
            value={num}
            onChange={setNum}
            data-testid="nm-num"
          />
          <Select
            label={t('newMusic.beatUnit')}
            testId="nm-den"
            value={den}
            options={[2, 4, 8, 16].map((d) => ({ value: String(d), label: String(d) }))}
            onChange={setDen}
          />
        </div>
        <Select
          label={t('newMusic.sampleRate')}
          testId="nm-rate"
          value={String(rate)}
          options={SAMPLE_RATES.map((r) => ({ value: String(r), label: t('newMusic.rateKhz', { khz: r / 1000 }) }))}
          onChange={(v) => setRate(Number(v))}
        />
      </div>
    </Dialog>
  )
}
