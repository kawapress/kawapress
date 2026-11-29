import type { MarkdownExit, RenderRule } from 'markdown-exit'
import { createHash } from 'node:crypto'

type RenderRuleArgs = Parameters<RenderRule>

interface TagRenderEnv {
  /** Route of the page being compiled. */
  path?: string
  /** Source path of the page, for messages. */
  sourcePath?: string
}

export interface InstallApiSignatureOptions {
  /** Tag name in Markdown. */
  tag: string
  /** URL prefix of the locale of a page: `''` for the root locale, `/en` for `en`. */
  prefixOf: (path: string) => string
  /** Declares the page component the rewritten tag uses. */
  onComponent: (env: RenderRuleArgs[3], component: { name: string, from: string }) => void
}

/** Module specifier prefix that the Vite plugin resolves; the query tells which symbol, locale and page. */
export const SIGNATURE_MODULE = 'virtual:kawapress-typedoc/signature'

const ATTRIBUTE_RE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

/**
 * Rewrites `<ApiSignature of="kawapress!defineConfig" />` into a page
 * component that carries the symbol's signature.
 *
 * The data lives in a Vite module: the symbol is looked up when the module
 * loads, so a mistake in `of` is reported with the page, and a source change
 * updates the page through the module graph.
 */
export function installApiSignature(markdown: MarkdownExit, options: InstallApiSignatureOptions): void {
  const tagRe = new RegExp(`<${escapeRegExp(options.tag)}(\\s[^>]*?)?\\s*/?>(?:\\s*</${escapeRegExp(options.tag)}>)?`, 'g')

  for (const rule of ['html_block', 'html_inline'] as const) {
    const original = markdown.renderer.rules[rule]
    markdown.renderer.rules[rule] = (tokens, index, renderOptions, env, renderer) => {
      const token = tokens[index]
      if (token.content.includes(`<${options.tag}`)) {
        token.content = token.content.replace(tagRe, (_match, attributes: string | undefined) => (
          rewriteTag(parseAttributes(attributes ?? ''), env, options)
        ))
      }
      return original
        ? original(tokens, index, renderOptions, env, renderer)
        : token.content
    }
  }
}

function rewriteTag(
  attributes: Record<string, string>,
  env: RenderRuleArgs[3],
  options: InstallApiSignatureOptions,
): string {
  const { path = '/', sourcePath } = (env ?? {}) as TagRenderEnv
  const page = sourcePath ?? path
  const of = attributes.of?.trim()
  if (!of) {
    throw new Error(`KawaPress TypeDoc: <${options.tag}> on ${page} needs \`of\`, for example <${options.tag} of="my-lib!myFunction" />.`)
  }

  // The id must not end in the page's `.md`, or Markdown transforms would take the module for a page.
  const query = new URLSearchParams({ of, prefix: options.prefixOf(path), page, kind: 'component' })
  const from = `${SIGNATURE_MODULE}?${query.toString()}`
  // One import per distinct symbol on the page.
  const name = `KawaApiSignature_${createHash('sha1').update(from).digest('hex').slice(0, 8)}`
  options.onComponent(env, { name, from })
  return `<${name} />`
}

function parseAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  for (const match of source.matchAll(ATTRIBUTE_RE)) {
    attributes[match[1]] = match[2] ?? match[3] ?? ''
  }
  return attributes
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
