/**
 * Color of a page tag, named like the Badge types: `tip` is green, `info`
 * neutral blue, `warning` amber and `danger` red.
 */
export type NagiTagType = 'info' | 'tip' | 'warning' | 'danger'

/** How one tag shows: its text and its color. Both fall back to the built-in tag, or the tag name and `info`. */
export interface NagiTagConfig {
  /** Text shown for the tag. */
  text?: string
  /** Color of the tag. */
  type?: NagiTagType
}

/** `themeConfig.tags`: display settings keyed by the tag name written in frontmatter. */
export type NagiTagsConfig = Record<string, NagiTagConfig>

/** A tag ready to draw. */
export interface ResolvedNagiTag {
  /** The name written in frontmatter. */
  name: string
  text: string
  type: NagiTagType
}

interface BuiltInTag {
  type: NagiTagType
  en: string
  zh: string
}

const BUILT_IN_TAGS: Readonly<Record<string, BuiltInTag>> = {
  new: { type: 'tip', en: 'New', zh: '新' },
  beta: { type: 'warning', en: 'Beta', zh: 'Beta' },
  experimental: { type: 'warning', en: 'Experimental', zh: '实验性' },
  deprecated: { type: 'danger', en: 'Deprecated', zh: '已废弃' },
}

const TAG_TYPES = new Set<string>(['info', 'tip', 'warning', 'danger'])

/**
 * The text and color of a tag: `themeConfig.tags` first, then the built-in
 * tag in the language of the current locale (Chinese or English, other
 * languages read English), then the name itself as an `info` tag.
 */
export function resolveNagiTag(
  name: string,
  config: NagiTagsConfig | undefined,
  lang = 'en',
): ResolvedNagiTag {
  const builtIn = Object.hasOwn(BUILT_IN_TAGS, name) ? BUILT_IN_TAGS[name] : undefined
  const override = config !== undefined && Object.hasOwn(config, name) ? config[name] : undefined
  const builtInText = builtIn && (lang.toLowerCase().startsWith('zh') ? builtIn.zh : builtIn.en)
  return {
    name,
    text: typeof override?.text === 'string' && override.text !== ''
      ? override.text
      : builtInText ?? name,
    type: override?.type !== undefined && TAG_TYPES.has(override.type)
      ? override.type
      : builtIn?.type ?? 'info',
  }
}

/**
 * The tag names of a page, read from its frontmatter `tags`. Values that are
 * not non-empty strings are skipped, a repeated name shows once, and a page
 * without any tag gives `undefined`.
 */
export function readPageTags(frontmatter: Readonly<Record<string, unknown>> | undefined): string[] | undefined {
  const value = frontmatter?.tags
  if (!Array.isArray(value)) {
    return
  }
  const tags = [...new Set(value.filter((tag): tag is string => typeof tag === 'string' && tag !== ''))]
  return tags.length > 0 ? tags : undefined
}
