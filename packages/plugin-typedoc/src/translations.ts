import type { TranslationFile } from './i18n/files'
import type { SyncResult } from './i18n/sync'
import type { TypedocPluginHandle } from './index'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, relative } from 'node:path'
import { isSourceLanguage, parseTranslationFile, serializeTranslationFile, translationPath } from './i18n/files'
import { describeCounts } from './i18n/status'
import { syncTranslationFile } from './i18n/sync'

export interface TranslationsCommandOptions {
  /** Only this language (`zh-CN`) or locale key (`root`); every locale with a translated language by default. */
  locale?: string
  /** Report what is missing or stale and write nothing. */
  check?: boolean
}

export interface TranslationFileResult {
  lang: string
  /** Path relative to the site root, with forward slashes. */
  file: string
  added: number
  changed: number
  removed: number
  missing: number
  stale: number
  /** `symbol key` lines of the texts still to translate. */
  pending: SyncResult['pending']
  /** True when the file was created or changed on disk. */
  written: boolean
}

/**
 * Creates or updates the translation files of every language that needs them:
 * one per module and language, brought in line with the current JSDoc text
 * (see `syncTranslationFile`). With `check` nothing is written.
 */
export async function runTranslations(
  handle: TypedocPluginHandle,
  options: TranslationsCommandOptions = {},
): Promise<TranslationFileResult[]> {
  const resolved = handle.resolved()
  const model = await handle.service.get('build')
  const results: TranslationFileResult[] = []

  for (const lang of translatedLanguages(handle, options.locale)) {
    for (const entry of model.entries) {
      const path = translationPath(resolved.translationsDir, lang, entry.slug)
      const before = existsSync(path) ? await readFile(path, 'utf8') : undefined
      const existing: TranslationFile | undefined = before === undefined ? undefined : parseTranslationFile(before, relative(resolved.root, path))
      const sync = syncTranslationFile(entry, existing)
      const after = serializeTranslationFile(sync.file)
      const changed = before !== after
      if (changed && !options.check) {
        await mkdir(dirname(path), { recursive: true })
        await writeFile(path, after)
      }
      results.push({
        lang,
        file: relative(resolved.root, path).replaceAll('\\', '/'),
        added: sync.added,
        changed: sync.changed,
        removed: sync.removed,
        missing: sync.counts.missing,
        stale: sync.counts.stale,
        pending: sync.pending,
        written: changed && !options.check,
      })
    }
  }
  return results
}

/** `3 stale, 12 missing`, or `up to date`. */
export function describeResult(result: TranslationFileResult): string {
  return describeCounts(result) ?? 'up to date'
}

/** The languages of the site's locales that are not the language of the JSDoc text. */
function translatedLanguages(handle: TypedocPluginHandle, requested: string | undefined): string[] {
  const { locales: only } = handle.resolved()
  const locales = Object.entries(handle.locales()).filter(([key]) => !only || only.includes(key))
  const available = [...new Set(locales.flatMap(([, locale]) => (isSourceLanguage(locale.lang) ? [] : [locale.lang as string])))]
  if (!requested) {
    return available
  }
  const match = locales.find(([key, locale]) => locale.lang === requested || key === requested)?.[1].lang
  if (!match || isSourceLanguage(match)) {
    const known = available.length > 0 ? `Languages with translations: ${available.join(', ')}.` : 'The site has no locale that needs translations.'
    throw new Error(`KawaPress TypeDoc: "${requested}" has no translations to write. ${known}`)
  }
  return [match]
}
