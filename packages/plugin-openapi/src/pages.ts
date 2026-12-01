import type { GeneratorPluginAPI, LocaleConfig, PluginPagesContext } from 'kawapress'
import type { ResolvedOpenApiOptions } from './options'
import type { PageContext } from './render/pages'
import type { LoadedApi, OpenApiService } from './service'
import { join } from 'node:path'
import { localePrefix } from './options'
import { labelsForLanguage } from './render/labels'
import { renderChangesPage, renderJourneyPage, renderModelPage, renderOperationPage, renderOverviewPage, renderResourcePage } from './render/pages'
import { createOpenApiLinks, modelSlug } from './render/routes'
import { SNAPSHOT_PATTERN } from './service'
import { diffSnapshots, sortSnapshots } from './snapshot/history'
import { createSnapshot } from './snapshot/snapshot'

export interface OpenApiPagesDeps {
  /** The resolved options; only read while pages are generated. */
  options: () => ResolvedOpenApiOptions
  locales: Readonly<Record<string, LocaleConfig>>
  only: readonly string[] | undefined
  /** Mount path, normalized. */
  route: string
  service: OpenApiService
  warn: (message: string) => void
}

/** The page of the changes group; its parameter lets the group produce no page at all. */
const CHANGES_PAGE = 'changes'

/**
 * Registers the pages of every locale: resource map, resources, operations,
 * models, journeys and changes. Routes depend only on the locale keys, so the
 * groups are declared before the site root is known.
 */
export function registerOpenApiPages(api: GeneratorPluginAPI, deps: OpenApiPagesDeps): void {
  const reported = new WeakSet<LoadedApi>()

  for (const key of localeKeys(deps)) {
    const prefix = localePrefix(key)
    const labels = labelsForLanguage(deps.locales[key]?.lang)
    const base = `${prefix}${deps.route}`
    const register = (route: string, generate: (context: PluginPagesContext) => Promise<unknown>): void => {
      api.pages(route, generate as never)
    }

    const prepare = async (context: PluginPagesContext): Promise<{ loaded: LoadedApi, page: PageContext }> => {
      const options = deps.options()
      await Promise.all([options.spec, ...options.workflows].map(file => context.read(file)))
      await context.glob(join(options.snapshotDir, SNAPSHOT_PATTERN))
      const loaded = await deps.service.get()
      if (!reported.has(loaded)) {
        reported.add(loaded)
        report(loaded, deps.warn)
      }
      return { loaded, page: { labels, links: createOpenApiLinks(loaded.model, prefix, deps.route) } }
    }

    register(base, async (context) => {
      const { loaded, page } = await prepare(context)
      return renderOverviewPage(loaded, page)
    })
    register(`${base}[resource]/`, async (context) => {
      const { loaded, page } = await prepare(context)
      return loaded.model.resources.map(resource => ({ resource: resource.slug, ...renderResourcePage(resource, loaded.model, page) }))
    })
    register(`${base}[resource]/[operation]`, async (context) => {
      const { loaded, page } = await prepare(context)
      const slugs = new Map(loaded.model.resources.map(resource => [resource.name, resource.slug]))
      return loaded.model.operations.map(operation => ({
        resource: slugs.get(operation.resource)!,
        operation: operation.slug,
        ...renderOperationPage(operation, page),
      }))
    })
    register(`${base}models/[model]`, async (context) => {
      const { loaded, page } = await prepare(context)
      return loaded.model.schemas.map(entry => ({ model: modelSlug(entry.name), ...renderModelPage(entry, loaded.model, page) }))
    })
    register(`${base}journeys/[journey]`, async (context) => {
      const { loaded, page } = await prepare(context)
      return loaded.model.workflows.map(workflow => ({ journey: workflow.slug, ...renderJourneyPage(workflow, deps.options().root, page) }))
    })
    register(`${base}[changes]`, async (context) => {
      const { loaded, page } = await prepare(context)
      return loaded.snapshots.length > 1 ? [{ changes: CHANGES_PAGE, ...renderChangesPage(loaded, page) }] : []
    })
  }
}

function localeKeys({ locales, only }: OpenApiPagesDeps): readonly string[] {
  const all = Object.keys(locales)
  const keys = only ?? all
  const unknown = keys.filter(key => !all.includes(key))
  if (unknown.length > 0) {
    throw new Error(`KawaPress OpenAPI: the option "locales" lists ${unknown.join(', ')}, but the site only has ${all.join(', ')}.`)
  }
  return keys
}

/** Build-time notes: bodies without examples, and how the spec differs from the latest snapshot. */
function report(loaded: LoadedApi, warn: (message: string) => void): void {
  const missing = loaded.model.operations.filter(operation => (
    operation.requestBody?.exampleGenerated
    || operation.responses.some(response => response.status.startsWith('2') && response.body?.exampleGenerated)
  ))
  if (missing.length > 0) {
    warn(`${missing.length} of ${loaded.model.operations.length} operations have a request or success response without an example; the pages show examples generated from the schema (${missing.slice(0, 3).map(operation => operation.id).join(', ')}${missing.length > 3 ? ', …' : ''}).`)
  }
  const latest = sortSnapshots(loaded.snapshots).at(-1)
  if (!latest) {
    return
  }
  const current = createSnapshot(loaded.model)
  const changes = diffSnapshots(latest, current)
  if (changes.length > 0 && latest.version !== current.version) {
    const breaking = changes.filter(change => change.kind === 'breaking').length
    warn(`${changes.length} changes since the snapshot of ${latest.version}${breaking ? `, ${breaking} breaking` : ''}. Run \`kawapress-openapi snapshot\` when ${current.version || 'the new version'} is released.`)
  }
  else if (changes.length > 0) {
    warn(`the spec differs from its own snapshot ${latest.version} in ${changes.length} places; bump info.version or run \`kawapress-openapi snapshot --force\`.`)
  }
}
