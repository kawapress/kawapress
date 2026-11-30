import type { Comment, CommentDisplayPart, Reflection } from 'typedoc'
import type { ApiSymbolId } from '../types'

/** Prefix of the link target the model gives to `{@link}` that resolved to a documented symbol. */
export const API_LINK_PREFIX = 'api:'

export interface CommentContext {
  /** The documented symbol that owns a reflection, if any. */
  resolveSymbol: (reflection: Reflection) => ApiSymbolId | undefined
  /** Reports a `{@link}` that could not be resolved. */
  warnUnresolved: (target: string) => void
}

export interface CommentParts {
  summary: string
  description: string
}

/** Markdown of display parts; a resolved `{@link}` becomes a link to `api:<id>`. */
export function partsToMarkdown(
  parts: readonly CommentDisplayPart[] | undefined,
  context: CommentContext,
): string {
  if (!parts) {
    return ''
  }
  return parts.map((part) => {
    switch (part.kind) {
      case 'text':
      case 'code':
        return part.text
      case 'inline-tag':
        return inlineTagToMarkdown(part, context)
      default:
        return part.text
    }
  }).join('').trim()
}

/** First paragraph and the rest of a comment summary. */
export function splitSummary(markdown: string): CommentParts {
  const text = markdown.trim()
  const fence = text.indexOf('```')
  const blank = text.search(/\n[ \t]*\n/)
  // A code block that starts before the first blank line belongs to the description.
  if (blank === -1 || (fence !== -1 && fence < blank)) {
    return fence === 0 ? { summary: '', description: text } : { summary: text, description: '' }
  }
  return {
    summary: text.slice(0, blank).trim(),
    description: text.slice(blank).trim(),
  }
}

export function tagMarkdown(
  comment: Comment | undefined,
  tag: `@${string}`,
  context: CommentContext,
): string | undefined {
  const found = comment?.getTag(tag as never)
  return found ? partsToMarkdown(found.content, context) : undefined
}

export function tagsMarkdown(
  comment: Comment | undefined,
  tag: `@${string}`,
  context: CommentContext,
): string[] {
  return (comment?.getTags(tag as never) ?? []).map(found => partsToMarkdown(found.content, context)).filter(Boolean)
}

function inlineTagToMarkdown(
  part: Extract<CommentDisplayPart, { kind: 'inline-tag' }>,
  context: CommentContext,
): string {
  if (part.tag !== '@link' && part.tag !== '@linkcode' && part.tag !== '@linkplain') {
    return ''
  }
  const label = part.text.trim()
  const { target } = part
  if (typeof target === 'string') {
    return `[${label}](${target})`
  }
  if (target && 'kind' in target) {
    const symbol = context.resolveSymbol(target as Reflection)
    if (symbol) {
      return `[\`${label}\`](${API_LINK_PREFIX}${symbol})`
    }
  }
  context.warnUnresolved(part.tsLinkText || label)
  return `\`${label}\``
}
