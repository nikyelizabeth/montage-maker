declare const __MM_CHANNEL__: string | undefined

/**
 * Which build this is. Stable and development builds keep separate settings, caches, jobs and work
 * folders, so an unfinished build never reads or rewrites the data the stable one uses.
 * Set at build time with MM_CHANNEL=stable; anything else is a development build.
 */
export const CHANNEL: 'stable' | 'dev' = typeof __MM_CHANNEL__ !== 'undefined' && __MM_CHANNEL__ === 'stable' ? 'stable' : 'dev'

export const APP_TITLE = CHANNEL === 'stable' ? 'Montage Maker' : 'Montage Maker Dev'

/** Folder name under %APPDATA% (the original "Montage Maker" folder is used by neither channel). */
export const DATA_FOLDER = CHANNEL === 'stable' ? 'Montage Maker Stable' : 'Montage Maker Dev'

export const WORK_FOLDER = CHANNEL === 'stable' ? 'montage-maker-work-stable' : 'montage-maker-work-dev'

export const OUTPUT_FOLDER = CHANNEL === 'stable' ? 'Montage Maker' : 'Montage Maker Dev'
