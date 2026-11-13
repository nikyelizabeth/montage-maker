/**
 * PQ-7: "What's new" for the release in development (pure data, no network). Only features that are built and reachable
 * in this build are listed; a feature still behind a flag or without playback verified on this machine says so here.
 * The demo action from Help > What's new shows the music items.
 * Item and dialog chrome strings live in the i18n catalogue (R14-whats-new-i18n / PQ-3 progressive extraction).
 */
import { SOURCE_LOCALE, translate } from './i18n'

export interface WhatsNewItem {
  /** Catalogue key for the title (src/shared/i18nCatalogue.ts). */
  titleKey: string
  /** Catalogue key for the detail line. */
  detailKey: string
  title: string
  detail: string
}

export interface WhatsNewChrome {
  title: string
  close: string
  openDemo: string
  demoNote: string
}

export const WHATS_NEW_RELEASE = '1.6.9'

const ITEM_IDS = ['instruments', 'midiClips', 'popOut', 'feedback'] as const

function itemFromId(id: (typeof ITEM_IDS)[number], locale: string = SOURCE_LOCALE): WhatsNewItem {
  const titleKey = `whatsNew.item.${id}.title`
  const detailKey = `whatsNew.item.${id}.detail`
  return {
    titleKey,
    detailKey,
    title: translate(titleKey, {}, locale),
    detail: translate(detailKey, {}, locale),
  }
}

/** Feature rows for the current release, rendered from the catalogue for `locale` (English by default). */
export function whatsNewItems(locale: string = SOURCE_LOCALE): readonly WhatsNewItem[] {
  return ITEM_IDS.map((id) => itemFromId(id, locale))
}

/** Dialog chrome (title uses `{version}`); renderer may call this once wired to t()/locale. */
export function whatsNewChrome(locale: string = SOURCE_LOCALE, version: string = WHATS_NEW_RELEASE): WhatsNewChrome {
  return {
    title: translate('whatsNew.title', { version }, locale),
    close: translate('whatsNew.close', {}, locale),
    openDemo: translate('whatsNew.openDemo', {}, locale),
    demoNote: translate('whatsNew.demoNote', {}, locale),
  }
}

/** English source list (module load); same strings the dialog uses today via WHATS_NEW_ITEMS. */
export const WHATS_NEW_ITEMS: readonly WhatsNewItem[] = Object.freeze(whatsNewItems())
