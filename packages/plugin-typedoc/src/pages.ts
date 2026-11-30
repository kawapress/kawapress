import type { GeneratorPluginAPI, LocaleConfig, PluginPagesContext } from 'kawapress'
import type { ResolvedTypedocOptions } from './options'
import type { ApiLabels } from './render/labels'
import type { ApiLinks } from './render/routes'
import type { ApiModelService } from './service'
import type { PackageHistory } from './snapshot/history'
import type { ApiModel } from './types'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { localizeForLanguage } from './i18n/load'
import { renderChangesPage } from './render/changes-page'
import { labelsForLanguage } from './render/labels'
import { renderModulePage, renderOverviewPage } from './render/module-pages'
import { createApiLinks, localePrefix } from './render/routes'
import { renderSymbolPage } from './render/symbol-page'
import { inferSince, loadHistories, summarizeUnreleased } from './snapshot/history'

export interface ApiPagesDeps {
  /** The resolved options; only read while pages are generated, after the site config is resolved. */
  options: () => ResolvedTypedocOptions
  /** Locales of the site config, which are known before the root is. */
  locales: Readonly<Record<string, LocaleConfig>>
  /** Locale keys the user limited the pages to. */
  only: readonly string[] | undefined
  /** Mount path as written in the options. */
  route: string
  service: ApiModelService
}

interface LocaleContext {
  labels: ApiLabels
  links: ApiLinks
}

const SNAPSHOT_PATTERN = '**/*.json'
/** The one page of the changes group: its parameter makes the group able to produce no page at all. */
const CHANGES_PAGE = 'changes'
const SOURCE_PATTERN = '*.{ts,tsx,mts,cts}'

/**
 * Registers the API pages of every locale: overview, one page per module, one
 * per symbol, and the changes page. Routes depend only on the locale keys, so
 * the groups are declared before the site root is known; each generator reads
 * the resolved options when it runs.
 */
export function registerApiPages(api: GeneratorPluginAPI, deps: ApiPagesDeps): void {
  const { service } = deps
  const reported = new WeakSet<ApiModel>()
  const warned = new Set<string>()

  for (const key of localeKeys(deps)) {
    const prefix = localePrefix(key)
    const lang = deps.locales[key]?.lang
    const labels = labelsForLanguage(lang)
    const base = `${prefix}${deps.route}`

    // The generator's route is a runtime string, so the route-derived parameter types do not apply.
    const register = (route: string, generate: (context: PluginPagesContext) => Promise<unknown>): void => {
      api.pages(route, generate as never)
    }

    const prepare = async (context: PluginPagesContext): Promise<{ model: ApiModel, analyzed: ApiModel, locale: LocaleContext }> => {
      const analyzed = await service.get(context.command)
      const options = deps.options()
      await trackSources(context, analyzed, options)
      const { model, warnings } = await localizeForLanguage(
        analyzed,
        lang,
        { folder: options.translationsDir, root: options.root },
        { list: (folder, language) => context.glob(join(folder, language, '*.json')), read: context.read },
      )
      for (const warning of warnings) {
        if (!warned.has(warning)) {
          warned.add(warning)
          console.warn(`KawaPress TypeDoc: ${warning}`)
        }
      }
      return { model, analyzed, locale: { labels, links: createApiLinks(model, prefix, options.route) } }
    }

    register(base, async (context) => {
      const { model, locale } = await prepare(context)
      const histories = await readHistories(context, deps.options())
      return renderOverviewPage(model, histories.length > 0, locale)
    })

    register(`${base}[entry]/`, async (context) => {
      const { model, locale } = await prepare(context)
      return model.entries.map(entry => ({ entry: entry.slug, ...renderModulePage(entry, locale) }))
    })

    register(`${base}[entry]/[symbol]`, async (context) => {
      const { model, locale } = await prepare(context)
      const since = inferSince(await readHistories(context, deps.options()))
      return model.entries.flatMap(entry => entry.categories.flatMap(category => category.symbols.map((symbol) => {
        const inferred = since.get(symbol.id)
        return {
          entry: entry.slug,
          symbol: symbol.name,
          ...renderSymbolPage(symbol, { ...locale, ...(inferred ? { since: inferred } : {}) }),
        }
      })))
    })

    register(`${base}[changes]`, async (context) => {
      const histories = await readHistories(context, deps.options())
      if (histories.length === 0) {
        return []
      }
      const { model, analyzed, locale } = await prepare(context)
      if (!reported.has(analyzed)) {
        reported.add(analyzed)
        for (const line of summarizeUnreleased(model, histories)) {
          console.warn(`KawaPress TypeDoc: ${line}`)
        }
      }
      return [{ changes: CHANGES_PAGE, ...renderChangesPage(histories, locale.labels, locale.links) }]
    })
  }
}

function localeKeys({ locales, only }: ApiPagesDeps): readonly string[] {
  const all = Object.keys(locales)
  const keys = only ?? all
  const unknown = keys.filter(key => !all.includes(key))
  if (unknown.length > 0) {
    throw new Error(`KawaPress TypeDoc: the option "locales" lists ${unknown.join(', ')}, but the site only has ${all.join(', ')}.`)
  }
  return keys
}

async function readHistories(
  context: PluginPagesContext,
  options: ResolvedTypedocOptions,
): Promise<PackageHistory[]> {
  const files = await context.glob(join(options.snapshotDir, SNAPSHOT_PATTERN))
  return loadHistories(files, context.read)
}

/**
 * Records what the pages depend on: every source file the analysis read, as a
 * file (an edit regenerates the pages), the TypeScript files of those folders
 * as a pattern (a file that appears or goes does too), and the package.json
 * files and the tsconfig. One pattern per folder keeps the match away from
 * `node_modules` and the rest of a large package.
 */
async function trackSources(
  context: PluginPagesContext,
  model: ApiModel,
  options: ResolvedTypedocOptions,
): Promise<void> {
  const folders = new Set(model.sourceFiles.map(file => dirname(file)))
  const roots = new Set([...folders].map(folder => packageRootOf(folder)))
  const files = [
    ...model.sourceFiles,
    ...[...roots].map(root => join(root, 'package.json')).filter(file => existsSync(file)),
    ...(options.tsconfig ? [options.tsconfig] : []),
  ]
  await context.glob([...folders].sort().map(folder => join(folder, SOURCE_PATTERN)))
  await Promise.all(files.map(file => context.read(file)))
}

const packageRoots = new Map<string, string>()

/** The nearest folder at or above `folder` with a package.json; `folder` itself when there is none. */
function packageRootOf(folder: string): string {
  let directory = folder
  const trail: string[] = []
  for (;;) {
    const known = packageRoots.get(directory)
    if (known) {
      trail.forEach(item => packageRoots.set(item, known))
      return known
    }
    trail.push(directory)
    if (existsSync(join(directory, 'package.json'))) {
      trail.forEach(item => packageRoots.set(item, directory))
      return directory
    }
    const parent = dirname(directory)
    if (parent === directory) {
      return folder
    }
    directory = parent
  }
}
