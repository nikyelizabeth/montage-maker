import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ACCENTS, ACCENT_LABEL, THEME_LABEL, type AccentName, type ThemeMode } from '../../../shared/appearance'
import { allPanels, validatePanels } from '../../../shared/panelRegistry'
import { applyAppearance } from '../appearance'
import '../styles.css'
import {
  Badge, Button, Card, Checkbox, Combobox, ContextMenu, CounterDisplay, Dialog, ErrorNotice, Fader, IconButton, InspectorRow, Knob, ListRow, Menu, Notice, Popover, ProgressBar, RadioGroup,
  SearchField, Section, SegmentedControl, Select, Skeleton, Slider, SplitButton, Switch, Tabs, TextField, ToastStack, Toolbar, Tooltip, type MenuEntry, type ToastItem, type Tone
} from './index'

/**
 * INTERNAL design gallery of the shared UI library (`?view=ui-gallery`). Opened only by the main process: unpackaged build +
 * MM_TEST_HOOKS=1 + isolated data + MM_TEST_GALLERY=ui. Everything shown is sample text; it is not a feature or project data.
 */
const TONES: Tone[] = ['neutral', 'ok', 'warn', 'error']
const COMBO = [{ value: 'a', label: 'Alpha preset' }, { value: 'b', label: 'Beta preset' }, { value: 'c', label: 'Gamma preset' }]
const MENU: MenuEntry[] = [
  { id: 'cut', label: 'Cut', shortcut: 'Ctrl+X' },
  { id: 'copy', label: 'Copy', shortcut: 'Ctrl+C' },
  { id: 'sep', separator: true },
  { id: 'pin', label: 'Pinned', checked: true },
  { id: 'off', label: 'Unavailable', disabled: true },
  { id: 'del', label: 'Delete', danger: true }
]

function Row({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="ug-row" aria-label={title}>
      <h3 className="ug-h">{title}</h3>
      <div className="ug-body">{children}</div>
    </section>
  )
}

function Gallery(): React.JSX.Element {
  const [theme, setTheme] = useState<ThemeMode>('mirage')
  const [accent, setAccent] = useState<AccentName>('purple')
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable')
  const [reduce, setReduce] = useState<'off' | 'on'>('off')
  const [on, setOn] = useState(true)
  const [chk, setChk] = useState(false)
  const [radio, setRadio] = useState<'x' | 'y' | 'z'>('x')
  const [tab, setTab] = useState<'one' | 'two' | 'three'>('one')
  const [seg, setSeg] = useState<'one' | 'two' | 'three'>('two')
  const [text, setText] = useState('Sample')
  const [search, setSearch] = useState('')
  const [sel, setSel] = useState<'a' | 'b'>('a')
  const [slide, setSlide] = useState(40)
  const [db, setDb] = useState(0)
  const [knob, setKnob] = useState(50)
  const [combo, setCombo] = useState('a')
  const [dialog, setDialog] = useState(false)
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null)
  const [toasts, setToasts] = useState<ToastItem[]>([{ id: 't1', text: 'Saved (sample)', tone: 'ok' }, { id: 't2', text: 'Export failed (sample)', tone: 'error', action: { label: 'Retry', run: () => undefined } }])
  const [rowSel, setRowSel] = useState(1)

  useEffect(() => {
    applyAppearance({ theme, accent })
    const root = document.documentElement
    root.dataset['density'] = density
    root.dataset['reduceMotion'] = reduce === 'on' ? 'true' : 'false'
  }, [theme, accent, density, reduce])

  const tabs = [{ id: 'one' as const, label: 'One' }, { id: 'two' as const, label: 'Two', badge: 3 }, { id: 'three' as const, label: 'Three', disabled: true }]
  const noop = (): void => undefined

  return (
    <div className="ug" style={{ padding: 16, overflow: 'auto', height: '100vh', boxSizing: 'border-box' }}>
      <header className="ug-head" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <h1 style={{ margin: 0, fontSize: 'var(--font-xl)' }}>UI library gallery</h1>
        <Select label="Theme" value={theme} options={(['mirage', 'light'] as ThemeMode[]).map((v) => ({ value: v, label: THEME_LABEL[v] }))} onChange={setTheme} />
        <Select label="Accent" value={accent} options={ACCENTS.map((v) => ({ value: v, label: ACCENT_LABEL[v] }))} onChange={setAccent} />
        <Select label="Density" value={density} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} onChange={setDensity} />
        <Select label="Reduce motion" value={reduce} options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]} onChange={setReduce} />
      </header>

      <Row title="Buttons">
        {(['primary', 'secondary', 'ghost', 'danger'] as const).map((k) => (
          <span key={k} style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
            <Button kind={k}>{k}</Button>
            <Button kind={k} selected>Selected</Button>
            <Button kind={k} disabled>Disabled</Button>
            <Button kind={k} loading>Loading</Button>
            <Button kind={k} error>Error</Button>
          </span>
        ))}
        <IconButton label="Icon button">★</IconButton>
        <IconButton label="Disabled icon" disabled>★</IconButton>
      </Row>
      <Row title="Toggles">
        <Switch label="Switch on/off" checked={on} onChange={setOn} />
        <Switch label="Switch disabled" checked disabled onChange={noop} />
        <Switch label="Switch error" checked={false} error hint="Needs attention" onChange={noop} />
        <Checkbox label="Checkbox" checked={chk} onChange={setChk} />
        <Checkbox label="Checkbox disabled" checked={false} disabled onChange={noop} />
        <RadioGroup label="Radio group" value={radio} options={[{ value: 'x', label: 'Option X' }, { value: 'y', label: 'Option Y' }, { value: 'z', label: 'Option Z', disabled: true }]} onChange={setRadio} />
      </Row>
      <Row title="Tabs and segmented">
        <Tabs label="Sample tabs" items={tabs} value={tab} onChange={setTab} />
        <SegmentedControl label="Sample segmented" items={tabs} value={seg} onChange={setSeg} />
        <Tabs label="Vertical tabs" items={tabs} value={tab} onChange={setTab} vertical />
      </Row>
      <Row title="Fields">
        <TextField label="Text field" value={text} onChange={setText} hint="A hint" />
        <TextField label="Text field with error" value="" onChange={noop} error="Required" />
        <TextField label="Text field disabled" value="Locked" onChange={noop} disabled />
        <SearchField label="Search" value={search} onChange={setSearch} />
        <Select label="Select" value={sel} options={[{ value: 'a', label: 'First' }, { value: 'b', label: 'Second' }]} onChange={setSel} />
        <Select label="Select disabled" value="a" options={[{ value: 'a', label: 'First' }]} onChange={noop} disabled />
        <Combobox label="Combobox" value={combo} options={COMBO} onChange={setCombo} />
      </Row>
      <Row title="Sliders, fader, knob">
        <Slider label="Slider" value={slide} min={0} max={100} reset={50} format={(v) => `${v} %`} onChange={setSlide} />
        <Slider label="Slider disabled" value={20} min={0} max={100} onChange={noop} disabled />
        <Fader label="Fader" db={db} onChange={setDb} />
        <Fader label="Fader disabled" db={-6} onChange={noop} disabled />
        <Knob label="Knob" value={knob} min={0} max={100} reset={50} format={(v) => `${v}`} onChange={setKnob} />
        <Knob label="Knob disabled" value={25} min={0} max={100} onChange={noop} disabled />
      </Row>
      <Row title="Display">
        {TONES.map((t) => <Badge key={t} tone={t}>{t}</Badge>)}
        <Card>Card</Card>
        <Card selected>Card selected</Card>
        <ProgressBar label="Progress" value={0.4} />
        <ProgressBar label="Progress indeterminate" />
        <CounterDisplay label="Timecode" value="00:01:02:03" />
        <ErrorNotice title="Something went wrong (sample)" action={<Button kind="secondary">Retry</Button>}>Nothing was lost.</ErrorNotice>
        <Notice onDismiss={() => undefined}>Some saved effects are not played in this version (sample).</Notice>
        <Skeleton lines={2} />
      </Row>
      <Row title="Layout">
        <Section title="Section"><InspectorRow label="Row label">Value</InspectorRow></Section>
        <div role="list" style={{ minWidth: 200 }}>
          {[0, 1, 2].map((i) => <ListRow key={i} selected={rowSel === i} disabled={i === 2} onClick={() => setRowSel(i)}>List row {i + 1}</ListRow>)}
        </div>
      </Row>
      <Row title="Popups">
        <Tooltip text="Tooltip text" shortcut="Ctrl+K"><Button>Hover for tooltip</Button></Tooltip>
        <Popover label="Popover" trigger="Open popover"><p style={{ margin: 8 }}>Popover body</p></Popover>
        <Menu label="Menu" trigger="Menu" entries={MENU} />
        <SplitButton label="Split action" shortcut="Ctrl+E" onClick={() => undefined} menuLabel="Split action options" entries={MENU}>Split action</SplitButton>
        <Button onClick={() => setDialog(true)}>Open dialog</Button>
        <span onContextMenu={(e) => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY }) }} data-testid="ctx-target" tabIndex={0} style={{ padding: 8 }}>Right-click here</span>
      </Row>
      <Row title="Toolbar">
        <Toolbar label="Sample toolbar" items={[{ id: 'a', label: 'Alpha', icon: 'A' }, { id: 'b', label: 'Beta', icon: 'B', pressed: true }, { id: 'c', label: 'Gamma', icon: 'C', disabled: true }, { id: 'd', label: 'Delta', icon: 'D', shortcut: 'Ctrl+D' }]} />
      </Row>
      {/* Studio framework (ARCH-B1): the live panel registry that AdvancedView, pop-out windows and main read. */}
      <Row title="Panel registry">
        <div role="list" aria-label="Registered panels" style={{ minWidth: 320 }}>
          {allPanels().map((p) => (
            <ListRow key={p.id}>
              {p.title} <Badge>{p.region}</Badge> <Badge tone={p.popOut === 'view-ready' ? 'ok' : 'neutral'}>{p.popOut === 'view-ready' ? 'Pops out' : 'Docked only'}</Badge>
              {p.sections.length ? <Badge>{`${p.sections.length} sections`}</Badge> : null}
            </ListRow>
          ))}
        </div>
        {validatePanels().length ? <ErrorNotice>{`${validatePanels().length} invalid panel entries`}</ErrorNotice> : <Notice>All panel entries valid</Notice>}
      </Row>

      {dialog ? (
        <Dialog title="Sample dialog" icon="warn" details={<><a href="#details">Details</a> · <a href="#copy">Copy error</a> · <a href="#log">Open log</a></>} onClose={() => setDialog(false)} actions={<><Button onClick={() => setDialog(false)}>Cancel</Button><Button kind="primary" onClick={() => setDialog(false)}>OK</Button></>}>
          <p>Dialog body text.</p>
        </Dialog>
      ) : null}
      {ctx ? <ContextMenu at={ctx} entries={MENU} label="Context menu" onClose={() => setCtx(null)} /> : null}
      <ToastStack items={toasts} onDismiss={(id) => setToasts(toasts.filter((t) => t.id !== id))} />
    </div>
  )
}

export function mountGallery(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Gallery />
    </StrictMode>
  )
}
