import { join } from 'node:path'

/** One translated text. */
export interface TranslationEntry {
  /** The English text the translation was written for. */
  original: string
  /** The translation; empty until someone writes it. */
  text: string
  /** The translation of an earlier English text, kept so a translator can see what changed. Remove it after updating `text`. */
  previous?: string
}

/** Content of `<folder>/<lang>/<module slug>.json`: symbol name (or `$module`), then key. */
export type TranslationFile = Record<string, Record<string, TranslationEntry>>

/** Languages of the JSDoc text itself need no translation. */
export function isSourceLanguage(lang: string | undefined): boolean {
  return !lang || lang.toLowerCase().startsWith('en')
}

export function translationPath(folder: string, lang: string, slug: string): string {
  return join(folder, lang, `${slug}.json`)
}

/** Reads a translation file; a file that is not the expected shape is an error that names it. */
export function parseTranslationFile(source: string, file: string): TranslationFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  }
  catch (error) {
    throw new Error(`KawaPress TypeDoc: ${file} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  if (!isRecord(parsed)) {
    throw new Error(`KawaPress TypeDoc: ${file} must hold an object of symbols.`)
  }
  const result: TranslationFile = {}
  for (const [symbol, keys] of Object.entries(parsed)) {
    if (!isRecord(keys)) {
      throw new Error(`KawaPress TypeDoc: ${file}: "${symbol}" must hold an object of keys.`)
    }
    result[symbol] = {}
    for (const [key, entry] of Object.entries(keys)) {
      if (!isRecord(entry) || typeof entry.original !== 'string' || typeof entry.text !== 'string'
        || (entry.previous !== undefined && typeof entry.previous !== 'string')) {
        throw new Error(`KawaPress TypeDoc: ${file}: "${symbol}"."${key}" needs string \`original\` and \`text\` (and optionally \`previous\`).`)
      }
      result[symbol][key] = {
        original: entry.original,
        text: entry.text,
        ...(entry.previous === undefined ? {} : { previous: entry.previous }),
      }
    }
  }
  return result
}

/** Two-space JSON with a trailing newline; the order of keys is the order of the object. */
export function serializeTranslationFile(file: TranslationFile): string {
  return `${JSON.stringify(file, null, 2)}\n`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
