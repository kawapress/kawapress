import type { MarkdownExit } from 'markdown-exit'
import type { ApiLinks } from '../render/routes'
import type { ApiModel, ApiSymbol } from '../types'
import { codeBlock } from '../render/markdown'
import { resolveApiLinks } from '../render/routes'

/** What `<ApiSignature>` shows, ready for both the HTML and the Markdown output. */
export interface SignatureData {
  name: string
  href: string
  /** Same content as Markdown, for the `.md` output of the page. */
  markdown: string
  /** Highlighted signature blocks. */
  codeHtml: string
  /** Summary rendered as inline HTML, with site-base links. */
  summaryHtml: string
}

export type SymbolLookup
  = | { symbol: ApiSymbol }
    | { error: string }

/** Finds `module!Name`, or a bare `Name` that exists in one module only. */
export function lookupSymbol(model: ApiModel, of: string): SymbolLookup {
  const symbols = model.entries.flatMap(entry => entry.categories.flatMap(category => category.symbols))
  if (of.includes('!')) {
    const symbol = symbols.find(item => item.id === of)
    return symbol ? { symbol } : { error: `"${of}" is not an exported symbol of the documented modules.` }
  }
  const matches = symbols.filter(item => item.name === of)
  if (matches.length === 1) {
    return { symbol: matches[0] }
  }
  if (matches.length === 0) {
    return { error: `"${of}" is not an exported symbol of the documented modules.` }
  }
  return { error: `"${of}" exists in ${matches.length} modules; write the full form, for example of="${matches[0].id}".` }
}

/**
 * Builds the data of a signature reference. `withBase` prefixes the links in
 * the HTML with the site base; the Markdown keeps site-relative links like the
 * generated pages do.
 */
export async function buildSignatureData(
  symbol: ApiSymbol,
  links: ApiLinks,
  markdown: MarkdownExit | undefined,
  withBase: (path: string) => string,
): Promise<SignatureData> {
  const href = links.symbol(symbol.id) ?? links.overview
  const summary = resolveApiLinks(symbol.summary, links)
  const source = [
    `**[${symbol.name}](${href})**`,
    ...symbol.signatures.map(signature => codeBlock(signature)),
    ...(summary ? [summary] : []),
  ].join('\n\n')

  const baseLinks: ApiLinks = { ...links, symbol: id => (links.symbol(id) ? withBase(links.symbol(id)!) : undefined) }
  return {
    name: symbol.name,
    href: withBase(href),
    markdown: source,
    codeHtml: (await Promise.all(symbol.signatures.map(signature => highlight(signature, markdown)))).join(''),
    summaryHtml: symbol.summary ? (markdown?.renderInline(resolveApiLinks(symbol.summary, baseLinks)) ?? '') : '',
  }
}

async function highlight(code: string, markdown: MarkdownExit | undefined): Promise<string> {
  const highlighted = await markdown?.options.highlight?.(code, 'ts', '', {})
  return highlighted ?? `<pre><code>${escapeHtml(code)}</code></pre>`
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
