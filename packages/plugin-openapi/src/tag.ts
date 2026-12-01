import type { MarkdownExit, RenderRule } from 'markdown-exit'
import { createHash } from 'node:crypto'
import { INTERNAL_TAG } from './render/pages'

type RenderRuleArgs = Parameters<RenderRule>

interface TagRenderEnv {
  /** Route of the page being compiled. */
  path?: string
  /** Source path of the page, for messages. */
  sourcePath?: string
}

/** Module specifier prefix the Vite plugin resolves; the query says which component and data. */
export const COMPONENT_MODULE = 'virtual:kawapress-openapi/component'

/** The tags authors and generated pages write, and the component kind each becomes. */
const TAGS: Record<string, { kind?: string, required: string[], example: string }> = {
  [INTERNAL_TAG]: { required: ['kind'], example: `<${INTERNAL_TAG} kind="endpoint" op="createOrder" />` },
  OpenApiOperation: { kind: 'card', required: ['op'], example: '<OpenApiOperation op="createOrder" />' },
  OpenApiSchema: { kind: 'schema', required: ['name'], example: '<OpenApiSchema name="Order" />' },
}

/** Attributes passed on to the data module. */
const PASSED = ['kind', 'op', 'name', 'workflow', 'fields', 'schema', 'journey']

const ATTRIBUTE_RE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const INLINE_RE = /^:api\{([^}\n]*)\}/
const INLINE_ATTRIBUTE_RE = /([a-z]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'}]+))/g

export interface InstallTagsOptions {
  /** URL prefix of the locale of a page: `''` for the root locale, `/en` for `en`. */
  prefixOf: (path: string) => string
  /** Declares the page component the rewritten tag uses. */
  onComponent: (env: RenderRuleArgs[3], component: { name: string, from: string }) => void
}

/**
 * Makes the plugin's tags work in Markdown pages: `<OpenApiOperation>`,
 * `<OpenApiSchema>`, the generated pages' `<KawaOpenApi>`, and the inline
 * `:api{op=createOrder}` become page components whose data a Vite module
 * looks up, so a wrong reference fails with the page named, and a spec change
 * updates the page through the module graph.
 */
export function installOpenApiTags(markdown: MarkdownExit, options: InstallTagsOptions): void {
  const names = Object.keys(TAGS).join('|')
  const tagRe = new RegExp(`<(${names})(\\s[^>]*?)?\\s*/?>(?:\\s*</(?:${names})>)?`, 'g')

  markdown.inline.ruler.before('emphasis', 'kawa_openapi_ref', (state, silent) => {
    if (state.src.charCodeAt(state.pos) !== 0x3A /* : */) {
      return false
    }
    const match = INLINE_RE.exec(state.src.slice(state.pos))
    if (!match) {
      return false
    }
    if (!silent) {
      const attributes: string[] = ['kind="ref"']
      for (const attribute of match[1].matchAll(INLINE_ATTRIBUTE_RE)) {
        attributes.push(`${attribute[1]}="${(attribute[2] ?? attribute[3] ?? attribute[4] ?? '').replaceAll('"', '&quot;')}"`)
      }
      const token = state.push('html_inline', '', 0)
      token.content = `<${INTERNAL_TAG} ${attributes.join(' ')} />`
    }
    state.pos += match[0].length
    return true
  })

  for (const rule of ['html_block', 'html_inline'] as const) {
    const original = markdown.renderer.rules[rule]
    markdown.renderer.rules[rule] = (tokens, index, renderOptions, env, renderer) => {
      const token = tokens[index]
      if (token.content.includes('<OpenApi') || token.content.includes(`<${INTERNAL_TAG}`)) {
        token.content = token.content.replace(tagRe, (_match, name: string, attributes: string | undefined) => (
          rewriteTag(name, parseAttributes(attributes ?? ''), env, options)
        ))
      }
      return original
        ? original(tokens, index, renderOptions, env, renderer)
        : token.content
    }
  }
}

function rewriteTag(name: string, attributes: Record<string, string>, env: RenderRuleArgs[3], options: InstallTagsOptions): string {
  const tag = TAGS[name]
  const { path = '/', sourcePath } = (env ?? {}) as TagRenderEnv
  const page = sourcePath ?? path
  const missing = tag.required.find(attribute => !attributes[attribute]?.trim())
  if (missing) {
    throw new Error(`KawaPress OpenAPI: <${name}> on ${page} needs \`${missing}\`, for example ${tag.example}.`)
  }
  const passed = Object.fromEntries(PASSED.filter(key => attributes[key]?.trim()).map(key => [key, attributes[key].trim()]))
  // The id must not end in the page's `.md`, or Markdown transforms would take the module for a page.
  const query = new URLSearchParams({
    ...passed,
    ...(tag.kind ? { kind: tag.kind } : {}),
    prefix: options.prefixOf(path),
    page,
    end: 'component',
  })
  const from = `${COMPONENT_MODULE}?${query.toString()}`
  const component = `KawaOpenApi_${createHash('sha1').update(from).digest('hex').slice(0, 10)}`
  options.onComponent(env, { name: component, from })
  return `<${component} />`
}

function parseAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  for (const match of source.matchAll(ATTRIBUTE_RE)) {
    attributes[match[1]] = (match[2] ?? match[3] ?? '').replaceAll('&quot;', '"')
  }
  return attributes
}
