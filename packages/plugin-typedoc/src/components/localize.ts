import type { TranslationFile } from '../i18n/files'
import type { ApiModel, ApiSymbol } from '../types'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import { isSourceLanguage, parseTranslationFile, translationPath } from '../i18n/files'
import { localizeSymbol } from '../i18n/overlay'
import { splitSymbolId } from '../render/routes'

/** Parsed files by path, reused while the text of the file is the same: one page of a large API loads many modules. */
const parsed = new Map<string, { source: string, file: TranslationFile }>()

export interface SymbolTranslationOptions {
  folder: string
  root: string
  /** Reports a translation file the result depends on, so a change reloads the module. */
  watch: (file: string) => void
}

/** The symbol in the language of a locale: its texts translated where a usable translation exists. */
export async function localizeSymbolFor(
  model: ApiModel,
  symbol: ApiSymbol,
  lang: string | undefined,
  options: SymbolTranslationOptions,
): Promise<ApiSymbol> {
  const slug = model.entries.find(entry => entry.name === splitSymbolId(symbol.id)?.entry)?.slug
  if (!lang || isSourceLanguage(lang) || !slug) {
    return symbol
  }
  const file = translationPath(options.folder, lang, slug)
  options.watch(file)
  if (!existsSync(file)) {
    return symbol
  }
  const source = await readFile(file, 'utf8')
  let cached = parsed.get(file)
  if (cached?.source !== source) {
    cached = { source, file: parseTranslationFile(source, relative(options.root, file)) }
    parsed.set(file, cached)
  }
  return localizeSymbol(symbol, cached.file)
}
