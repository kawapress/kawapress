import type { MarkdownExit } from 'markdown-exit'
import type { UserConfig } from 'vite'
import type {
  BuildArtifactsContext,
  GeneratorPluginAPI,
  KawaPressPlugin,
  PageBuildArtifact,
  PageDataContext,
} from '../api/plugin'
import type { PageData } from '../core/extension-points'
import type { FrontmatterSchemaEntry } from '../core/frontmatter-schema'
import type { ResolvedSiteConfig, SiteConfig } from '../core/site'
import type { PageRegistration } from '../generator/page-group'
import { assertPageDataSerializable } from '../core/site'
import {
  createPluginHandlerRegistry,
  runPluginSetup,
} from './execution'

export interface GeneratorPluginRunner {
  runConfig: (config: SiteConfig) => Promise<void>
  runConfigResolved: (config: ResolvedSiteConfig) => Promise<void>
  /** Runs the `markdown()` handlers on a Markdown renderer. */
  runMarkdown: (markdown: MarkdownExit) => Promise<void>
  /** Every `pages()` call, in plugin order and then call order. */
  getPageRegistrations: () => readonly PageRegistration[]
  /** Every `frontmatter()` call, in plugin order. */
  getFrontmatterSchemas: () => readonly FrontmatterSchemaEntry[]
  /** Runs the `pageData()` handlers on the data of one page. */
  runPageData: (
    pageData: PageData,
    context: Readonly<PageDataContext>,
  ) => Promise<void>
  /** Runs the `pageArtifact()` handlers on one built page. */
  runPageArtifact: (
    artifact: Readonly<PageBuildArtifact>,
  ) => Promise<void>
  /** Runs the `vite()` handlers on a Vite config. */
  runVite: (config: UserConfig) => Promise<void>
  /** Runs the `buildArtifacts()` handlers; every page that went through `runPageArtifact()` is added to the context. */
  runBuildArtifacts: (
    context: Omit<BuildArtifactsContext, 'pages'>,
  ) => Promise<void>
  /** The pages that went through `runPageArtifact()` so far. */
  getPageArtifacts: () => readonly PageBuildArtifact[]
}

export interface GeneratorPluginRunnerOptions {
  /** `dev` while serving the site, `build` for `kawapress build`. Default `build`. */
  command?: 'dev' | 'build'
}

export async function createGeneratorPluginRunner(
  plugins: KawaPressPlugin[],
  options: GeneratorPluginRunnerOptions = {},
): Promise<GeneratorPluginRunner> {
  const command = options.command ?? 'build'
  const configHandlers = createPluginHandlerRegistry<SiteConfig>('generator', 'config')
  const configResolvedHandlers = createPluginHandlerRegistry<ResolvedSiteConfig>('generator', 'configResolved')
  const markdownHandlers = createPluginHandlerRegistry<MarkdownExit>('generator', 'markdown')
  const pageRegistrationsByPlugin: PageRegistration[][] = []
  let pagesClosed = false
  const frontmatterSchemas: FrontmatterSchemaEntry[] = []
  const pageDataHandlers = createPluginHandlerRegistry<PageData, Readonly<PageDataContext>>('generator', 'pageData', {
    afterEachHandle: assertPageDataSerializable,
  })
  const pageArtifactHandlers = createPluginHandlerRegistry<Readonly<PageBuildArtifact>>(
    'generator',
    'pageArtifact',
  )
  const viteHandlers = createPluginHandlerRegistry<UserConfig>('generator', 'vite')
  const buildArtifactHandlers = createPluginHandlerRegistry<BuildArtifactsContext>(
    'generator',
    'buildArtifacts',
  )
  const pageArtifacts = new Map<string, PageBuildArtifact>()
  assertUniquePluginNames(plugins)

  const getPageArtifacts = (): readonly PageBuildArtifact[] => (
    [...pageArtifacts.values()].sort((left, right) => (
      left.sourcePath.localeCompare(right.sourcePath)
    ))
  )

  for (const plugin of plugins) {
    const pluginPageRegistrations: PageRegistration[] = []
    pageRegistrationsByPlugin.push(pluginPageRegistrations)
    const api: GeneratorPluginAPI = {
      command,
      config: handler => configHandlers.add(plugin.name, handler),
      configResolved: handler => configResolvedHandlers.add(plugin.name, handler),
      markdown: handler => markdownHandlers.add(plugin.name, handler),
      pages: (route, source) => {
        if (pagesClosed) {
          throw new Error(
            `KawaPress: plugin ${JSON.stringify(plugin.name)} called api.pages() after configResolved(). Register pages in setup(), config() or configResolved().`,
          )
        }
        pluginPageRegistrations.push({ pluginName: plugin.name, route, source })
      },
      frontmatter: (schema) => {
        frontmatterSchemas.push({ owner: plugin.name, schema })
      },
      pageData: handler => pageDataHandlers.add(plugin.name, handler),
      pageArtifact: handler => pageArtifactHandlers.add(plugin.name, handler),
      vite: handler => viteHandlers.add(plugin.name, handler),
      buildArtifacts: handler => buildArtifactHandlers.add(plugin.name, handler),
    }

    await runPluginSetup(
      'generator',
      plugin.name,
      () => plugin.setup(api),
    )
  }

  return {
    runConfig: configHandlers.run,
    async runConfigResolved(config) {
      try {
        await configResolvedHandlers.run(config)
      }
      finally {
        pagesClosed = true
      }
    },
    async runMarkdown(markdown) {
      pagesClosed = true
      await markdownHandlers.run(markdown)
    },
    getPageRegistrations: () => pageRegistrationsByPlugin.flat(),
    getFrontmatterSchemas: () => frontmatterSchemas,
    async runPageData(pageData, context) {
      pagesClosed = true
      await pageDataHandlers.run(pageData, context)
    },
    async runPageArtifact(artifact) {
      pagesClosed = true
      pageArtifacts.set(artifact.sourcePath, artifact)
      await pageArtifactHandlers.run(artifact)
    },
    async runVite(config) {
      pagesClosed = true
      await viteHandlers.run(config)
    },
    async runBuildArtifacts(context) {
      pagesClosed = true
      await buildArtifactHandlers.run({
        pages: getPageArtifacts(),
        ...context,
      })
    },
    getPageArtifacts,
  }
}

/**
 * A name identifies a plugin: presets replace plugins by name and the runtime
 * loads `<name>/runtime`. Two plugins with one name would run twice.
 */
function assertUniquePluginNames(plugins: readonly KawaPressPlugin[]): void {
  const seen = new Set<string>()
  for (const plugin of plugins) {
    if (seen.has(plugin.name)) {
      throw new Error(
        `KawaPress: plugin ${JSON.stringify(plugin.name)} is registered more than once. `
        + 'To change a plugin a preset already includes, pass one plugin with the same name in `plugins`; it replaces the preset\'s.',
      )
    }
    seen.add(plugin.name)
  }
}
