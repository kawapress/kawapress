import type { ApiModel } from '../types'
import type { TranslationFile } from './files'
import type { TranslationSet } from './overlay'
import { relative } from 'node:path'
import { isSourceLanguage, parseTranslationFile, translationPath } from './files'
import { localizeModel } from './overlay'
import { describeCounts } from './status'

/** How translation files are found and read; page generators read through the core so edits are tracked. */
export interface TranslationReader {
  /** Absolute paths of the JSON files in the language folder of `folder`. */
  list: (folder: string, lang: string) => Promise<string[]>
  read: (file: string) => Promise<string>
}

export interface TranslationLocation {
  /** Absolute folder with one sub folder per language. */
  folder: string
  /** Site root, for the paths in messages. */
  root: string
}

export interface LocalizedResult {
  model: ApiModel
  /** One line per module whose translations are not complete. */
  warnings: string[]
}

/** The translation files of the modules in `slugs` among the `listed` ones; modules without a file are left out. */
export async function loadTranslationSet(
  location: TranslationLocation,
  lang: string,
  slugs: readonly string[],
  listed: readonly string[],
  reader: TranslationReader,
): Promise<TranslationSet> {
  const existing = new Set(listed.map(file => file.replaceAll('\\', '/')))
  const set = new Map<string, TranslationFile>()
  for (const slug of slugs) {
    const file = translationPath(location.folder, lang, slug)
    if (existing.has(file.replaceAll('\\', '/'))) {
      set.set(slug, parseTranslationFile(await reader.read(file), relative(location.root, file)))
    }
  }
  return set
}

/**
 * The model in the language of a locale. A language without any translation
 * file keeps the English text and says nothing, because it does not use the
 * translations; otherwise each module with texts still to translate gets one
 * warning line.
 */
export async function localizeForLanguage(
  model: ApiModel,
  lang: string | undefined,
  location: TranslationLocation,
  reader: TranslationReader,
): Promise<LocalizedResult> {
  if (!lang || isSourceLanguage(lang)) {
    return { model, warnings: [] }
  }
  const listed = await reader.list(location.folder, lang)
  if (listed.length === 0) {
    return { model, warnings: [] }
  }
  const set = await loadTranslationSet(location, lang, model.entries.map(entry => entry.slug), listed, reader)
  const localized = localizeModel(model, set)
  const warnings = model.entries.flatMap((entry) => {
    const counts = describeCounts(localized.counts.get(entry.slug) ?? { missing: 0, stale: 0 })
    const file = relative(location.root, translationPath(location.folder, lang, entry.slug)).replaceAll('\\', '/')
    return counts ? [`${file}: ${counts}`] : []
  })
  return { model: localized.model, warnings }
}
