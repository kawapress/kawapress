import type { ApiSkillOptions, TypedocPluginOptions } from './types'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { normalizeRoute } from './render/routes'

export const DEFAULT_ROUTE = 'api/'
const DEFAULT_SNAPSHOT_DIR = 'api-snapshots'
const DEFAULT_TRANSLATIONS_DIR = 'api-i18n'

export interface ResolvedTypedocOptions {
  /** Absolute site root. */
  root: string
  /** Entries with absolute source files. */
  entries: { name: string, file: string }[]
  /** Absolute tsconfig path, when one was given or found. */
  tsconfig?: string
  /** Mount path with a leading and a trailing slash, for example `/api/`. */
  route: string
  /** Locale keys to generate pages for; every locale when undefined. */
  locales?: string[]
  categoryOrder: string[]
  /** Absolute snapshot folder. */
  snapshotDir: string
  skill?: ApiSkillOptions
  /** Absolute folder with the translations of the JSDoc text. */
  translationsDir: string
}

/** Validates the plugin options and makes every path absolute against the site root. */
export function resolveTypedocOptions(options: TypedocPluginOptions, root: string): ResolvedTypedocOptions {
  const entries = Object.entries(options.entries ?? {}).map(([name, file]) => ({ name, file: resolve(root, file) }))
  if (entries.length === 0) {
    throw new Error('KawaPress TypeDoc: `entries` needs at least one module, for example { "my-lib": "../src/index.ts" }.')
  }
  for (const entry of entries) {
    if (!existsSync(entry.file)) {
      throw new Error(`KawaPress TypeDoc: the entry "${entry.name}" points at ${entry.file}, which does not exist.`)
    }
  }
  const slugs = new Map<string, string>()
  for (const { name } of entries) {
    const slug = name.replaceAll('/', '-')
    const other = slugs.get(slug)
    if (other) {
      throw new Error(`KawaPress TypeDoc: the entries "${other}" and "${name}" would share the page path "${slug}".`)
    }
    slugs.set(slug, name)
  }

  const tsconfig = options.tsconfig
    ? resolve(root, options.tsconfig)
    : findUp('tsconfig.json', dirname(entries[0].file))
  if (options.tsconfig && !existsSync(tsconfig as string)) {
    throw new Error(`KawaPress TypeDoc: tsconfig ${tsconfig} does not exist.`)
  }

  return {
    root,
    entries,
    ...(tsconfig ? { tsconfig } : {}),
    route: normalizeRoute(options.route ?? DEFAULT_ROUTE),
    ...(options.locales ? { locales: options.locales } : {}),
    categoryOrder: options.categoryOrder ?? [],
    snapshotDir: resolve(root, options.snapshotDir ?? DEFAULT_SNAPSHOT_DIR),
    ...(options.skill ? { skill: options.skill } : {}),
    translationsDir: resolve(root, options.translations ?? DEFAULT_TRANSLATIONS_DIR),
  }
}

function findUp(name: string, from: string): string | undefined {
  let directory = from
  for (;;) {
    const candidate = join(directory, name)
    if (existsSync(candidate)) {
      return candidate
    }
    const parent = dirname(directory)
    if (parent === directory) {
      return undefined
    }
    directory = parent
  }
}
