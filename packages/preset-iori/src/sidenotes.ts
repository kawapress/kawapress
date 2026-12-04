import type { MarkdownExit } from 'markdown-exit'
import { footnote } from '@mdit/plugin-footnote'
import { useMarkdownItPlugin } from 'kawapress'

type Token = ReturnType<MarkdownExit['parse']>[number]
interface CoreState {
  tokens: Token[]
  env: { frontmatter?: Record<string, unknown> }
  Token: new (type: string, tag: string, nesting: -1 | 0 | 1) => Token
}

const SOURCE_PREFIX_RE = /^(?:—{1,2}|--)\s*/

/**
 * Footnotes become sidenotes: each note moves next to the block that cites
 * it, inside a group the stylesheet hangs in the right margin on wide
 * screens and shows below the block otherwise. A page with
 * `sidenotes: false` keeps the usual list at the bottom.
 *
 * The last line of a quote that starts with `— ` becomes its source.
 */
export function installSidenotes(md: MarkdownExit): void {
  useMarkdownItPlugin(md, footnote)

  md.renderer.rules.footnote_caption = (tokens, index) => String((tokens[index]!.meta as { id: number }).id + 1)
  md.renderer.rules.footnote_ref = (tokens, index, options, env, self) => {
    const { href, anchorId } = tokens[index]!.meta as { href: string, anchorId: string }
    const caption = self.rules.footnote_caption!(tokens, index, options, env, self)
    return `<sup class="iori-fnref"><a href="${md.utils.escapeHtml(href)}" id="${md.utils.escapeHtml(anchorId)}">${caption}</a></sup>`
  }

  md.core.ruler.after('footnoteTail', 'iori_sidenotes', (state) => {
    const core = state as unknown as CoreState
    if (core.env.frontmatter?.sidenotes === false) {
      return
    }
    moveFootnotesToSidenotes(core)
  })
  md.core.ruler.push('iori_quote_source', (state) => {
    markQuoteSources((state as unknown as CoreState).tokens)
  })
}

function moveFootnotesToSidenotes(state: CoreState): void {
  const { tokens } = state
  const blockStart = tokens.findIndex(token => token.type === 'footnote_block_open')
  if (blockStart === -1) {
    return
  }
  const blockEnd = tokens.findIndex((token, index) => index > blockStart && token.type === 'footnote_block_close')
  const notes = new Map<number, Token[]>()
  let current: Token[] | undefined
  for (const token of tokens.slice(blockStart + 1, blockEnd)) {
    if (token.type === 'footnote_open') {
      current = []
      notes.set((token.meta as { id: number }).id, current)
    }
    else if (token.type === 'footnote_close') {
      current = undefined
    }
    else if (token.type !== 'footnote_anchor') {
      current?.push(token)
    }
  }

  const body = tokens.slice(0, blockStart)
  const output: Token[] = []
  const html = (content: string): Token => {
    const token = new state.Token('html_block', '', 0)
    token.content = content
    return token
  }
  let index = 0
  while (index < body.length) {
    const end = topLevelBlockEnd(body, index)
    const segment = body.slice(index, end + 1)
    const ids = citedNotes(segment)
    if (ids.length === 0) {
      output.push(...segment)
    }
    else {
      output.push(html('<div class="iori-sn-group">\n'), ...segment, html('<aside class="iori-sidenotes">\n'))
      for (const id of ids) {
        output.push(
          html(`<div class="iori-sidenote" id="footnote${id + 1}"><span class="iori-sidenote__num">${id + 1}</span>`),
          ...(notes.get(id) ?? []),
          html('</div>\n'),
        )
      }
      output.push(html('</aside>\n</div>\n'))
    }
    index = end + 1
  }
  state.tokens = output
}

/** Index of the last token of the top-level block that starts at `start`. */
function topLevelBlockEnd(tokens: readonly Token[], start: number): number {
  if (tokens[start]!.nesting !== 1) {
    return start
  }
  let depth = 0
  for (let index = start; index < tokens.length; index++) {
    depth += tokens[index]!.nesting
    if (depth === 0) {
      return index
    }
  }
  return tokens.length - 1
}

/** Ids of the notes a block cites, each once, in order. */
function citedNotes(segment: readonly Token[]): number[] {
  const ids: number[] = []
  for (const token of segment) {
    for (const child of token.children ?? []) {
      if (child.type === 'footnote_ref') {
        const { id } = child.meta as { id: number }
        if (!ids.includes(id)) {
          ids.push(id)
        }
      }
    }
  }
  return ids
}

/** The last paragraph of a quote that starts with a dash becomes its source line. */
function markQuoteSources(tokens: Token[]): void {
  for (let index = 0; index < tokens.length; index++) {
    if (tokens[index]!.type !== 'blockquote_close') {
      continue
    }
    const close = tokens[index - 1]
    const inline = tokens[index - 2]
    const open = tokens[index - 3]
    if (close?.type !== 'paragraph_close' || inline?.type !== 'inline' || open?.type !== 'paragraph_open') {
      continue
    }
    const first = inline.children?.[0]
    if (first?.type !== 'text' || !SOURCE_PREFIX_RE.test(first.content)) {
      continue
    }
    // A quote of one line is a quote, not a source.
    if (tokens[index - 4]?.type === 'blockquote_open') {
      continue
    }
    first.content = first.content.replace(SOURCE_PREFIX_RE, '')
    open.attrJoin('class', 'iori-quote-source')
  }
}
