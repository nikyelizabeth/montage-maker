import {
  AUDIO_CODECS,
  audioPresets,
  audioSummary,
  cleanAudio,
  CONTAINER_CODECS,
  kHz,
  presetOfAudio,
  type AudioCodec,
  type AudioContainer,
  type AudioQuality
} from '../../../shared/audioQuality'

interface Props {
  container: AudioContainer
  value: AudioQuality
  onChange: (q: AudioQuality) => void
  /** Quick Mode: presets only. */
  quick: boolean
  /**
   * `mix`: the montage's 48 kHz stereo mix (no "same as source"; rates above 48 kHz aren't offered).
   * `files`: source files whose rate, channels and depth vary.
   */
  source: 'mix' | 'files'
}

/** Audio encoding settings, limited to what the container can hold. */
export function AudioQualityPicker({ container, value, onChange, quick, source }: Props): React.JSX.Element {
  const files = source === 'files'
  const presets = audioPresets(container, { keepSource: files })
  const presetId = presetOfAudio(container, value, { keepSource: files })
  const info = AUDIO_CODECS[value.codec]
  const set = (patch: Partial<AudioQuality>): void => onChange(cleanAudio(container, { ...value, ...patch }))
  const rates = files ? info.rates : info.rates.filter((r) => r <= 48000)
  const codecs = CONTAINER_CODECS[container]
  return (
    <div className="audio-quality">
      <label
        className="field"
        title={`Ready-made sound quality for the ${files ? 'converted files' : 'exported montage'}. Shows “Custom” when the detailed settings don't match a preset.`}
      >
        <span>Sound</span>
        <select
          value={presetId ?? 'custom'}
          onChange={(e) => {
            const p = presets.find((x) => x.id === e.target.value)
            if (p) onChange(cleanAudio(container, p.q))
          }}
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
          {!presetId && <option value="custom">Custom · {audioSummary(value)}</option>}
        </select>
      </label>
      {!quick && (
        <div className="row wrap audio-advanced">
          {codecs.length > 1 && (
            <label className="field" title="How the sound is compressed. Only codecs this file format can hold are listed.">
              <span>Codec</span>
              <select value={value.codec} onChange={(e) => onChange(cleanAudio(container, { codec: e.target.value as AudioCodec, depth: files ? undefined : 24 }))}>
                {codecs.map((c) => (
                  <option key={c} value={c}>
                    {AUDIO_CODECS[c].label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {info.bitrates && (
            <label className="field" title="Kilobits per second of sound. Higher sounds better and makes bigger files; 192–256 kbps suits most music.">
              <span>Bitrate</span>
              <select value={value.bitrate} onChange={(e) => set({ bitrate: Number(e.target.value) })}>
                {info.bitrates.map((b) => (
                  <option key={b} value={b}>
                    {b} kbps
                  </option>
                ))}
              </select>
            </label>
          )}
          {info.depths && (
            <label className="field" title="Bits per sample for uncompressed or lossless sound. 16-bit is CD quality; 24-bit and 32-bit float leave more headroom but make bigger files.">
              <span>Bit depth</span>
              <select value={value.depth ?? (files ? '' : 24)} onChange={(e) => set({ depth: e.target.value ? (Number(e.target.value) as AudioQuality['depth']) : undefined })}>
                {files && <option value="">Same as the source</option>}
                {info.depths.map((d) => (
                  <option key={d} value={d}>
                    {d === 32 ? '32-bit float' : `${d}-bit`}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="field" title={
            rates.length === 1
              ? `Fixed: ${info.label} always uses ${kHz(rates[0])}.`
              : files
                ? 'Samples per second. 44.1 kHz is CD quality and 48 kHz is the video standard; a rate is never raised above the source’s.'
                : 'Samples per second. The mix is made at 48 kHz; a lower rate makes slightly smaller files.'
          }>
            <span>Sample rate</span>
            <select disabled={rates.length === 1} value={value.rate ?? ''} onChange={(e) => set({ rate: e.target.value ? Number(e.target.value) : undefined })}>
              <option value="">{files ? 'Same as the source' : rates.length === 1 ? kHz(rates[0]) : '48 kHz (the mix)'}</option>
              {rates.length > 1 &&
                rates
                  .filter((r) => files || r !== 48000)
                  .map((r) => (
                    <option key={r} value={r}>
                      {kHz(r)}
                    </option>
                  ))}
            </select>
          </label>
          <label className="field" title={files ? 'Mono mixes the sound down to one channel; stereo is never made from a mono source.' : 'Mono mixes the stereo montage sound down to one channel.'}>
            <span>Channels</span>
            <select value={value.channels ?? ''} onChange={(e) => set({ channels: e.target.value ? (Number(e.target.value) as 1 | 2) : undefined })}>
              <option value="">{files ? 'Same as the source' : 'Stereo (the mix)'}</option>
              <option value={1}>Mono</option>
              {files && <option value={2}>Stereo</option>}
            </select>
          </label>
        </div>
      )}
      <p className="hint small">
        {files
          ? 'Nothing is resampled or remixed unless a setting or the format needs it, and a rate or channel count is never raised above the source’s. '
          : 'The sound is mixed at 48 kHz stereo; EQ and loudness are set in the Mixer, not here. '}
        Higher settings can’t restore detail the source doesn’t have: re-encoding a 128 kbps file at 320 kbps only makes it bigger.
      </p>
    </div>
  )
}
