/**
 * Outward-facing product name (BR-1). Display text only.
 * Never use this for: appId, productName in package.json (install folder, userData), data/work/output folder
 * names (src/main/channel.ts), the updater feed, installer/latest.yml names, encryption contexts, or the
 * project file extension and schema identifiers. Those keep their 1.6.1 values so existing profiles open unchanged.
 */
export const BRAND_NAME = 'Montage Mirage'
