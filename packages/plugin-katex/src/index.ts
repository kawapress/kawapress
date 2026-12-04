import type { KatexOptions } from 'katex'
import type { KawaPressPlugin, PageComponentEnv } from 'kawapress'
import type { MarkdownExit } from 'markdown-exit'
import type { Plugin } from 'vite'
import { createRequire } from 'node:module'
import { tex } from '@mdit/plugin-tex'
import katex from 'katex'
import { addPageComponent, definePlugin, useMarkdownItPlugin } from 'kawapress'
import 'katex/contrib/mhchem'

/**
 * KaTeX options a site can set. The plugin owns `displayMode`, `output`,
 * `throwOnError` and `globalGroup`, because static rendering depends on them.
 */
export type KatexPluginOptions = Pick<
  KatexOptions,
  | 'colorIsTextColor'
  | 'errorColor'
  | 'fleqn'
  | 'leqno'
  | 'maxExpand'
  | 'maxSize'
  | 'minRuleThickness'
  | 'strict'
  | 'trust'
> & {
  /**
   * TeX macros available on every page, for example
   * `{ '\\RR': '\\mathbb{R}' }`. A `\gdef` in one formula reaches the later
   * formulas of the same page, never another page.
   */
  macros?: Record<string, string>
}

type MathKind = 'inline' | 'block'

const PLUGIN_NAME = '@kawapress/plugin-katex'
const STYLES_COMPONENT = 'KawaKatexStyles'
const STYLES_MODULE = resolveStylesModule()
/** Only the stylesheet `styles.ts` imports, marked by its query, is rewritten. */
const STYLESHEET_RE = /[\\/]katex[\\/]dist[\\/]katex(?:\.min)?\.css\?(?:.*&)?kawa-katex(?:[&=]|$)/

/**
 * Renders `$…$` and `$$…$$` with KaTeX while Markdown compiles. Readers get
 * finished HTML with MathML for assistive technology; KaTeX's stylesheet and
 * fonts only load on pages that contain math.
 */
export function katexPlugin(options: KatexPluginOptions = {}): KawaPressPlugin {
  return definePlugin({
    name: PLUGIN_NAME,
    setup(api) {
      api.vite((config) => {
        (config.plugins ??= []).push(katexStylesheetPlugin())
      })
      api.markdown((markdown) => {
        installKatex(markdown, options)
      })
    },
  })
}

export default katexPlugin

/**
 * Installs the math syntax and the KaTeX renderer on a Markdown instance.
 *
 * The delimiter rules come from `@mdit/plugin-tex`, the same parser the
 * MathJax plugin uses, so a page reads the same with either engine.
 */
export function installKatex(
  markdown: MarkdownExit,
  options: KatexPluginOptions = {},
): void {
  const { macros: siteMacros = {}, ...katexOptions } = options
  const pages = new WeakMap<object, { macros: NonNullable<KatexOptions['macros']>, styled: boolean }>()

  const pageState = (env: unknown) => {
    // Without a page env (a bare `render()` call) every formula stands alone.
    const key = isObject(env) ? env : {}
    let state = pages.get(key)
    if (!state) {
      state = { macros: { ...siteMacros }, styled: false }
      pages.set(key, state)
    }
    return state
  }

  useMarkdownItPlugin(markdown, tex, {
    render(content: string, displayMode: boolean, env: unknown) {
      const state = pageState(env)
      const html = katex.renderToString(content.trim(), {
        ...katexOptions,
        displayMode,
        // KaTeX lays the formula out in HTML and hides a MathML copy from
        // sighted readers, so screen readers and copy as text both work.
        output: 'htmlAndMathml',
        // A typo shows the source in `errorColor` instead of failing the build.
        throwOnError: false,
        macros: state.macros,
      })

      let styles = ''
      if (!state.styled && isObject(env)) {
        state.styled = true
        addPageComponent(env as PageComponentEnv, { name: STYLES_COMPONENT, from: STYLES_MODULE })
        styles = `<${STYLES_COMPONENT} />`
      }
      return styles + decorateMath(html, displayMode ? 'block' : 'inline')
    },
  })
}

/**
 * Marks the formula root for styling and keeps Vue away from it: `v-pre`
 * stops `{{` in the TeX annotation from being read as interpolation.
 */
function decorateMath(html: string, kind: MathKind): string {
  if (kind === 'inline') {
    return html.replace(/^<span(?=[\s>])/, '<span v-pre data-kawa-math="inline"')
  }
  // `tabindex` lets keyboard users scroll a formula wider than the page.
  return `<div v-pre data-kawa-math="block" tabindex="0">${html}</div>\n`
}

/**
 * Puts KaTeX's stylesheet into the `kawa.plugin` layer, so themes and sites
 * can override it, and keeps only the WOFF2 fonts: every browser KawaPress
 * targets reads them, and the WOFF and TTF copies would only bloat the build.
 */
export function katexStylesheetPlugin(): Plugin {
  return {
    name: `${PLUGIN_NAME}:stylesheet`,
    enforce: 'pre',
    transform(code, id) {
      if (!STYLESHEET_RE.test(id)) {
        return
      }
      return {
        code: `@layer kawa.plugin {\n${trimFontSources(code)}\n}\n`,
        map: null,
      }
    },
  }
}

export function trimFontSources(css: string): string {
  return css.replace(
    /,\s*url\([^)]*\.(?:woff|ttf)\)\s*format\((["'])(?:woff|truetype)\1\)/g,
    '',
  )
}

function isObject(value: unknown): value is object {
  return value !== null && (typeof value === 'object' || typeof value === 'function')
}

/**
 * Absolute path of the style component, so Vite resolves it no matter which
 * package the site installed.
 */
function resolveStylesModule(): string {
  const specifier = `${PLUGIN_NAME}/styles`
  try {
    return createRequire(import.meta.url).resolve(specifier)
  }
  catch {
    return specifier
  }
}
