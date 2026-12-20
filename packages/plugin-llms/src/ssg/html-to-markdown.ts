import type { TranslatorConfig } from 'node-html-markdown'
import type { PageLinkContext } from './page-links'
import { NodeHtmlMarkdown } from 'node-html-markdown'
import { parse, TextNode } from 'node-html-parser'
import {
  SSG_MD_RAW_ATTRIBUTE,
  SSG_MD_ROOT_ATTRIBUTE,
} from '../constants'
import { markdownLines } from './markdown-lines'
import { rewriteMarkdownLinks } from './markdown-links'
import { resolvePageMarkdownLink } from './page-links'

function rawMarkdownConfig(textContent: string): TranslatorConfig {
  return {
    content: textContent,
    noEscape: true,
    preserveWhitespace: true,
    recurse: false,
    surroundingNewlines: false,
  }
}

const converter = new NodeHtmlMarkdown({
  bulletMarker: '-',
  codeBlockStyle: 'fenced',
  emDelimiter: '*',
  keepDataImages: true,
  maxConsecutiveNewlines: 20,
  useInlineLinks: false,
}, {
  div: ({ node, base }) => node.hasAttribute(SSG_MD_RAW_ATTRIBUTE)
    ? rawMarkdownConfig(node.textContent)
    : base ?? { surroundingNewlines: 2 },
  span: ({ node, base }) => node.hasAttribute(SSG_MD_RAW_ATTRIBUTE)
    ? rawMarkdownConfig(node.textContent)
    : base ?? { surroundingNewlines: false },
})

/**
 * Turns the SSG-MD render of a page into Markdown. With `links`, in-site page
 * links of both channels point at the `.md` copies of their pages: the
 * Markdown the author wrote and the links Vue rendered.
 */
export function renderHtmlToMarkdown(html: string, links?: PageLinkContext): string {
  const document = parse(html)
  const root = document.querySelector(`[${SSG_MD_ROOT_ATTRIBUTE}]`)
  if (!root) {
    throw new Error(
      `KawaPress LLMS: rendered page did not contain [${SSG_MD_ROOT_ATTRIBUTE}].`,
    )
  }

  for (const anchor of root.querySelectorAll('a.header-anchor')) {
    anchor.remove()
  }
  if (links) {
    for (const anchor of root.querySelectorAll('a[href]')) {
      const url = resolvePageMarkdownLink(anchor.getAttribute('href')!, links, 'rendered')
      if (url !== undefined) {
        anchor.setAttribute('href', url)
      }
    }
    for (const raw of root.querySelectorAll(`[${SSG_MD_RAW_ATTRIBUTE}]`)) {
      const markdown = rewriteMarkdownLinks(
        raw.textContent,
        href => resolvePageMarkdownLink(href, links, 'authored'),
      )
      raw.set_content(new TextNode(escapeHtmlText(markdown), raw))
    }
  }
  const markdown = converter.translate(root.innerHTML)
  return normalizeMarkdown(markdown)
}

export function normalizeMarkdown(markdown: string): string {
  const normalized = markdown
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .trim()
  return normalized ? `${collapseBlankLines(normalized)}\n` : ''
}

function collapseBlankLines(markdown: string): string {
  const output: string[] = []
  for (const { line, code } of markdownLines(markdown)) {
    if (code || line.trim()) {
      output.push(line)
    }
    else if (output.at(-1) !== '') {
      output.push('')
    }
  }
  return output.join('\n')
}

function escapeHtmlText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}
