/** Official presets a generated site can start from. */
export const sitePresets = ['nagi', 'iori'] as const

export type SitePreset = (typeof sitePresets)[number]

const presetLabels: Record<SitePreset, string> = {
  nagi: 'nagi — Documentation & project site',
  iori: 'iori — Personal blog',
}

/** Human-readable choice label shown in the interactive preset prompt. */
export function presetLabel(preset: SitePreset): string {
  return presetLabels[preset]
}

export function isSitePreset(value: string): value is SitePreset {
  return (sitePresets as readonly string[]).includes(value)
}
