import type {
  TransformerTwoslashOptions,
} from '@shikijs/twoslash/core'
import type { KawaPressPlugin, PageComponentEnv } from 'kawapress'
import type { LanguageRegistration, ShikiTransformer } from 'shiki'
import { createRequire } from 'node:module'
import {
  transformerMetaHighlight,
  transformerNotationDiff,
  transformerNotationErrorLevel,
  transformerNotationFocus,
  transformerNotationHighlight,
} from '@shikijs/transformers'
import { createTransformerFactory } from '@shikijs/twoslash/core'
import { addPageComponent, createMarkdownRenderer as createCoreMarkdownRenderer, definePlugin } from 'kawapress'
import { useRuntimeDependencies } from 'kawapress/generator'
import { bundledLanguagesInfo, createHighlighter } from 'shiki'
import { rendererFloatingVue, TWOSLASH_MENU_TAG } from './renderer-floating-vue'

export type TwoslashOptions = Omit<
  TransformerTwoslashOptions,
  'renderer' | 'twoslasher'
>

interface ShikiPluginBaseOptions {
  /** Grammars to load, replacing the default list. */
  langs?: (string | LanguageRegistration)[]
  /**
   * Grammar registrations loaded after `langs`, as with VitePress's `languages`
   * option. A registration with the name of a loaded grammar replaces it.
   */
  languages?: LanguageRegistration[]
  transformers?: ShikiTransformer[]
  twoslash?: boolean | TwoslashOptions
}

export interface ShikiThemePair extends Record<string, string> {
  light: string
  dark: string
}

export type ShikiPluginOptions = ShikiPluginBaseOptions & (
  | { theme?: string, themes?: never }
  | { theme?: never, themes: ShikiThemePair }
)

const require = createRequire(import.meta.url)

const PLUGIN_NAME = '@kawapress/plugin-shiki'
const V_PRE_TRANSFORMER_NAME = 'kawapress:v-pre'
const RUNTIME_DEPENDENCIES = ['floating-vue']
const TWOSLASH_MENU_COMPONENT = 'KawaTwoslashMenu'
const TWOSLASH_MENU_MODULE = resolveTwoslashMenuModule()
/** Light and dark output switch with the page `color-scheme` through `light-dark()`. */
const DEFAULT_THEMES: ShikiThemePair = { light: 'github-light', dark: 'github-dark' }
const TWOSLASH_LANGS = ['ts', 'tsx', 'js', 'jsx', 'json', 'vue']
const PRELOADED_LANGS = [
  'bash',
  'css',
  'diff',
  'html',
  'js',
  'json',
  'jsx',
  'md',
  'shell',
  'ts',
  'tsx',
  'vue',
  'yaml',
]

export function shikiPlugin(options: ShikiPluginOptions = {}): KawaPressPlugin {
  const { theme, themes } = resolveThemes(options)
  const transformers = createTransformers(options)

  return definePlugin({
    name: PLUGIN_NAME,
    setup(api) {
      api.markdown(async (markdown) => {
        const highlighter = await createHighlighter({
          themes: themes ? Object.values(themes) : [theme],
          langs: resolveLanguages(options),
        })
        markdown.options.highlight = (str, lang, attrs, env) =>
          highlightCode(highlighter, str, lang, attrs, env, {
            theme,
            themes,
          }, transformers)
      })
      api.vite((config) => {
        useRuntimeDependencies(config, PLUGIN_NAME, RUNTIME_DEPENDENCIES)
      })
    },
  })
}

export default shikiPlugin

export type ShikiMarkdownRendererOptions = ShikiPluginOptions

/** One theme when `theme` is set, otherwise the given or default light/dark pair. */
function resolveThemes(options: ShikiPluginOptions): { theme: string, themes?: ShikiThemePair } {
  if (options.theme)
    return { theme: options.theme }
  const themes = options.themes ?? DEFAULT_THEMES
  return { theme: themes.light, themes }
}

function resolveLanguages(options: ShikiPluginOptions): (string | LanguageRegistration)[] {
  return [...(options.langs ?? PRELOADED_LANGS), ...(options.languages ?? [])]
}

/**
 * Creates a standalone Markdown renderer with the same Shiki output as pages.
 * Build-time demo and snippet loaders can use this instead of VitePress.
 */
export async function createMarkdownRenderer(
  options: ShikiMarkdownRendererOptions = {},
) {
  const { theme, themes } = resolveThemes(options)
  const highlighter = await createHighlighter({
    themes: themes ? Object.values(themes) : [theme],
    langs: resolveLanguages(options),
  })
  const transformers = createTransformers(options)
  return createCoreMarkdownRenderer({
    highlight: (str, lang, attrs, env) => highlightCode(
      highlighter,
      str,
      lang,
      attrs,
      env as PageComponentEnv,
      { theme, themes },
      transformers,
    ),
  })
}

type Highlighter = Awaited<ReturnType<typeof createHighlighter>>

/**
 * Absolute path of the module that default-exports the Twoslash menu.
 *
 * The page SFC imports it, and a page cannot resolve a package that only the
 * preset depends on, so the export map is resolved from this package instead of
 * relying on the package manager layout of the site.
 */
function resolveTwoslashMenuModule(): string {
  const specifier = '@kawapress/plugin-shiki/twoslash-menu'
  try {
    return require.resolve(specifier)
  }
  catch {
    return specifier
  }
}

function createTransformers(
  options: ShikiPluginOptions,
): ShikiTransformer[] {
  const transformers: ShikiTransformer[] = [
    transformerMetaHighlight(),
    transformerNotationDiff(),
    transformerNotationFocus({
      classActiveLine: 'has-focus',
      classActivePre: 'has-focused-lines',
    }),
    transformerNotationHighlight(),
    transformerNotationErrorLevel(),
    createSemanticAnnotationTransformer(),
    createVPreTransformer(),
  ]

  if (options.twoslash) {
    const twoslashOptions = options.twoslash === true
      ? {}
      : options.twoslash
    transformers.push(createTwoslashTransformer(twoslashOptions))
  }

  transformers.push(...(options.transformers ?? []))
  transformers.push(createRenderedLineCountTransformer())
  return transformers
}

function createSemanticAnnotationTransformer(): ShikiTransformer {
  return {
    name: 'kawapress:semantic-code-annotations',
    code(node) {
      for (const child of node.children) {
        if (child.type !== 'element') {
          continue
        }
        const classes = child.properties.class
        const classNames = new Set(Array.isArray(classes)
          ? classes.map(String)
          : classes ? [String(classes)] : [])
        if (!classNames.has('line')) {
          continue
        }
        if (classNames.has('diff') && classNames.has('remove')) {
          child.tagName = 'del'
        }
        else if (classNames.has('diff') && classNames.has('add')) {
          child.tagName = 'ins'
        }
        else if (classNames.has('highlighted') || classNames.has('has-focus')) {
          child.tagName = 'mark'
        }
      }
    },
  }
}

function createRenderedLineCountTransformer(): ShikiTransformer {
  return {
    name: 'kawapress:rendered-line-count',
    code(node) {
      const lineCount = node.children.filter((child) => {
        if (child.type !== 'element') {
          return false
        }
        const classes = child.properties.class
        return Array.isArray(classes)
          ? classes.map(String).includes('line')
          : typeof classes === 'string'
            && classes.split(/\s+/).includes('line')
      }).length
      this.pre.properties['data-kawa-line-count'] = Math.max(1, lineCount)
    },
  }
}

/** Shiki versions expose different metadata types for the same twoslash flag. */
function hasTwoslashMeta(meta: unknown): boolean {
  return typeof meta === 'object'
    && meta !== null
    && 'twoslash' in meta
    && Boolean((meta as { twoslash?: unknown }).twoslash)
}

function createVPreTransformer(): ShikiTransformer {
  return {
    name: V_PRE_TRANSFORMER_NAME,
    pre(node) {
      if (!hasTwoslashMeta(this.meta)) {
        node.properties['v-pre'] = ''
      }
    },
  }
}

/**
 * Hooks the lazy Twoslash transformer forwards. `postprocess` is its own: it
 * escapes the Twoslash output for the Vue template.
 */
const TRANSFORMER_HOOKS = ['preprocess', 'tokens', 'span', 'line', 'code', 'pre', 'root'] as const
/** Twoslash's own trigger for `explicitTrigger: true`. */
const TWOSLASH_TRIGGER_RE = /\btwoslash\b/

interface HookContext { options: { meta?: { __raw?: string } } }
type TransformerHook = (this: HookContext, ...args: unknown[]) => unknown

/**
 * Twoslash runs the TypeScript compiler, and loading it takes a few hundred
 * milliseconds of every `dev` and `build`, also on sites that never write a
 * Twoslash block. The checker is therefore loaded the first time a code block
 * can trigger it. With the default explicit trigger that is a block whose meta
 * says `twoslash`; with a custom `filter` or `explicitTrigger` every block may,
 * so the first block loads it. Until then no block can have Twoslash output,
 * which is exactly what the real transformer would produce as well.
 */
function createTwoslashTransformer(
  options: TwoslashOptions,
): ShikiTransformer {
  let transformer: ShikiTransformer | undefined
  const mayTrigger = (meta: { __raw?: string } | undefined): boolean => (
    options.filter !== undefined
    || options.explicitTrigger !== undefined
    || TWOSLASH_TRIGGER_RE.test(meta?.__raw ?? '')
  )
  const load = (): ShikiTransformer => {
    transformer ??= createTransformerFactory(
      createTwoslasher(options.twoslashOptions),
      rendererFloatingVue(),
    )({
      langs: TWOSLASH_LANGS,
      ...options,
      explicitTrigger: options.explicitTrigger ?? true,
    })
    return transformer
  }

  const lazy: ShikiTransformer = { name: 'kawapress:twoslash' }
  for (const hook of TRANSFORMER_HOOKS) {
    (lazy as Record<string, TransformerHook>)[hook] = function (this: HookContext, ...args: unknown[]) {
      if (hook === 'preprocess' && transformer === undefined && mayTrigger(this.options.meta)) {
        load()
      }
      const real = transformer?.[hook] as TransformerHook | undefined
      return real?.apply(this, args)
    }
  }

  lazy.postprocess = function (html) {
    if (hasTwoslashMeta(this.meta)) {
      return html.replaceAll('{', '&#123;')
    }
    return html
  }
  return lazy
}

/** `twoslash-vue` loads TypeScript, so it is required only once a block needs it. */
function createTwoslasher(options: TwoslashOptions['twoslashOptions']) {
  const { createTwoslasher } = require('twoslash-vue') as typeof import('twoslash-vue')
  return createTwoslasher(options)
}

function highlightCode(
  highlighter: Highlighter,
  str: string,
  lang: string,
  attrs: string,
  env: PageComponentEnv,
  themeOptions: {
    theme: string
    themes?: ShikiThemePair
  },
  transformers: ShikiTransformer[],
): string {
  const langName = (lang || 'txt').toLowerCase()
  const loaded = highlighter.getLoadedLanguages().includes(langName)
    || loadBundledLanguage(highlighter, langName)
  const commonOptions = {
    lang: loaded ? langName : 'txt',
    transformers,
    meta: { __raw: attrs },
  }

  const code = str.replace(/\r?\n$/, '')
  const html = themeOptions.themes
    ? highlighter.codeToHtml(code, {
        ...commonOptions,
        themes: themeOptions.themes,
        defaultColor: 'light-dark()',
      })
    : highlighter.codeToHtml(code, {
        ...commonOptions,
        theme: themeOptions.theme,
      })

  declareTwoslashMenu(env, html)
  return html
}

/**
 * Loads a grammar Shiki bundles the first time a block uses it, so a site never
 * lists `python` or `go` up front. Markdown renders synchronously, so the grammar
 * module is required synchronously (Node ≥ 22.12 can `require()` ES modules).
 */
function loadBundledLanguage(highlighter: Highlighter, name: string): boolean {
  const info = bundledLanguagesInfo.find(language => language.id === name || language.aliases?.includes(name))
  if (!info) {
    return false
  }
  try {
    highlighter.loadLanguageSync(require(`@shikijs/langs/${info.id}`).default)
    return highlighter.getLoadedLanguages().includes(name)
  }
  catch {
    return false
  }
}

/**
 * A page only imports the menu component when a code block really rendered one,
 * so pages without Twoslash never download floating-vue.
 */
function declareTwoslashMenu(env: PageComponentEnv, html: string): void {
  if (!html.includes(`<${TWOSLASH_MENU_TAG}`)) {
    return
  }
  addPageComponent(env, {
    name: TWOSLASH_MENU_COMPONENT,
    from: TWOSLASH_MENU_MODULE,
  })
}
