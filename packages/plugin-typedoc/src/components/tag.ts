import type { MarkdownExit, RenderRule } from 'markdown-exit'
import { createHash } from 'node:crypto'

type RenderRuleArgs = Parameters<RenderRule>

interface TagRenderEnv {
  /** Route of the page being compiled. */
  path?: string
  /** Source path of the page, for messages. */
  sourcePath?: string
}

/** Module specifier prefix that the Vite plugin resolves for `<ApiSignature>`; the query tells which symbol, locale and page. */
export const SIGNATURE_MODULE = 'virtual:kawapress-typedoc/signature'
/** The same for `<ApiFields>`. */
export const FIELDS_MODULE = 'virtual:kawapress-typedoc/fields'

/** A tag whose data the Vite plugin looks up when its module loads. */
interface DataTag {
  name: string
  module: string
  /** Attributes the tag cannot do without, with an example of the whole tag for the error message. */
  required: readonly string[]
  example: string
}

export const DATA_TAGS: readonly DataTag[] = [
  { name: 'ApiSignature', module: SIGNATURE_MODULE, required: ['of'], example: '<ApiSignature of="my-lib!myFunction" />' },
  { name: 'ApiFields', module: FIELDS_MODULE, required: ['of', 'scope'], example: '<ApiFields of="my-lib!myFunction" scope="usage.0" />' },
]

/** Tags of the usage tabs: plain page components that the generated pages write out themselves. */
export const USAGES_TAG = 'KawaApiUsages'
export const USAGE_TAG = 'KawaApiUsage'

export interface InstallApiTagsOptions {
  /** URL prefix of the locale of a page: `''` for the root locale, `/en` for `en`. */
  prefixOf: (path: string) => string
  /** Declares the page component the rewritten tag uses. */
  onComponent: (env: RenderRuleArgs[3], component: { name: string, from: string }) => void
  /** Absolute paths of the modules that default-export the usage tab components. */
  usageComponents: { usages: string, usage: string }
}

const ATTRIBUTE_RE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

/**
 * Makes the plugin's tags work in Markdown pages:
 *
 * - `<ApiSignature of="kawapress!defineConfig" />` and
 *   `<ApiFields of="..." scope="..." />` become page components that carry
 *   their data. The data lives in a Vite module: the symbol is looked up when
 *   the module loads, so a mistake in `of` is reported with the page, and a
 *   source change updates the page through the module graph.
 * - `<KawaApiUsages>` and `<KawaApiUsage>`, which the generated symbol pages
 *   contain, are only declared as page components.
 */
export function installApiTags(markdown: MarkdownExit, options: InstallApiTagsOptions): void {
  const pattern = DATA_TAGS.map(tag => escapeRegExp(tag.name)).join('|')
  const tagRe = new RegExp(`<(${pattern})(\\s[^>]*?)?\\s*/?>(?:\\s*</(?:${pattern})>)?`, 'g')

  for (const rule of ['html_block', 'html_inline'] as const) {
    const original = markdown.renderer.rules[rule]
    markdown.renderer.rules[rule] = (tokens, index, renderOptions, env, renderer) => {
      const token = tokens[index]
      if (token.content.includes('<Api')) {
        token.content = token.content.replace(tagRe, (_match, name: string, attributes: string | undefined) => (
          rewriteTag(DATA_TAGS.find(tag => tag.name === name)!, parseAttributes(attributes ?? ''), env, options)
        ))
      }
      if (token.content.includes(`<${USAGES_TAG}`)) {
        options.onComponent(env, { name: USAGES_TAG, from: options.usageComponents.usages })
        options.onComponent(env, { name: USAGE_TAG, from: options.usageComponents.usage })
      }
      return original
        ? original(tokens, index, renderOptions, env, renderer)
        : token.content
    }
  }
}

function rewriteTag(
  tag: DataTag,
  attributes: Record<string, string>,
  env: RenderRuleArgs[3],
  options: InstallApiTagsOptions,
): string {
  const { path = '/', sourcePath } = (env ?? {}) as TagRenderEnv
  const page = sourcePath ?? path
  const missing = tag.required.find(name => !attributes[name]?.trim())
  if (missing) {
    throw new Error(`KawaPress TypeDoc: <${tag.name}> on ${page} needs \`${missing}\`, for example ${tag.example}.`)
  }

  // The id must not end in the page's `.md`, or Markdown transforms would take the module for a page.
  const query = new URLSearchParams({
    ...Object.fromEntries(tag.required.map(name => [name, attributes[name].trim()])),
    prefix: options.prefixOf(path),
    page,
    kind: 'component',
  })
  const from = `${tag.module}?${query.toString()}`
  // One import per distinct tag on the page.
  const name = `Kawa${tag.name}_${createHash('sha1').update(from).digest('hex').slice(0, 8)}`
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
