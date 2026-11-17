/**
 * App setting: RAM the sampler may use for long samples that play from disk (protocol 42 stream pool), in MiB.
 * Read when the audio engine first streams a sample; a change applies the next time the audio engine starts (the service fixes
 * its pool once streaming started). Not part of the project format.
 */
export const SAMPLE_STREAM_BUDGET_CHOICES_MB = [256, 512, 1024, 2048, 4096] as const
export type SampleStreamBudgetMb = (typeof SAMPLE_STREAM_BUDGET_CHOICES_MB)[number]
export const DEFAULT_SAMPLE_STREAM_BUDGET_MB: SampleStreamBudgetMb = 512

export const isSampleStreamBudgetMb = (v: unknown): v is SampleStreamBudgetMb =>
  typeof v === 'number' && (SAMPLE_STREAM_BUDGET_CHOICES_MB as readonly number[]).includes(v)

export const sampleStreamBudgetLabel = (mb: SampleStreamBudgetMb): string =>
  `${mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`}${mb === DEFAULT_SAMPLE_STREAM_BUDGET_MB ? ' (default)' : ''}`
