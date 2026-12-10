import { escapeSegmentText, SEGMENT_ATTRIBUTE } from './translation'

/**
 * The part of a DOM node the segment walk reads. The browser DOM and the HTML
 * parser of the build both have it, so the build and the page number the
 * markers of a segment the same way.
 */
export interface SegmentNode {
  readonly nodeType: number
  readonly childNodes: ArrayLike<SegmentNode>
}

interface SegmentElement extends SegmentNode {
  readonly tagName: string
  getAttribute: (name: string) => string | null | undefined
}

const ELEMENT_NODE = 1
const TEXT_NODE = 3

/**
 * Inline elements whose text is translated with the segment. An element with
 * a class belongs to a plugin or the theme, such as a heading anchor, so it
 * stays as it is.
 */
const WRAP_TAGS = new Set(['A', 'ABBR', 'B', 'CITE', 'DEL', 'DFN', 'EM', 'I', 'INS', 'MARK', 'Q', 'S', 'SMALL', 'STRONG', 'SUB', 'SUP', 'U'])

/** A child of a segment: text, an element translated with it, or an element kept whole. */
export type SegmentPart<N extends SegmentNode>
  = | { kind: 'text', node: N }
    | { kind: 'wrap', index: number, node: N, parts: SegmentPart<N>[] }
    | { kind: 'void', index: number, node: N }

/** Why a segment cannot be walked: it holds a node that is neither element nor text. */
export class UnsupportedSegmentError extends Error {}

function isElement(node: SegmentNode): node is SegmentElement {
  return node.nodeType === ELEMENT_NODE
}

function containsSegment(element: SegmentElement): boolean {
  return Array.from(element.childNodes).some(child =>
    isElement(child) && (child.getAttribute(SEGMENT_ATTRIBUTE) != null || containsSegment(child)))
}

function isWrap(element: SegmentElement): boolean {
  return WRAP_TAGS.has(element.tagName.toUpperCase())
    && !element.getAttribute('class')
    && element.getAttribute(SEGMENT_ATTRIBUTE) == null
    && !containsSegment(element)
}

/**
 * The children of a segment, with the markers numbered from 1 in document
 * order. Throws {@link UnsupportedSegmentError} for a comment or another
 * node a translation could not put back.
 */
export function walkSegment<N extends SegmentNode>(root: N): SegmentPart<N>[] {
  let next = 0
  const walk = (parent: SegmentNode): SegmentPart<N>[] => Array.from(parent.childNodes, (child) => {
    const node = child as N
    if (child.nodeType === TEXT_NODE) {
      return { kind: 'text', node }
    }
    if (!isElement(child)) {
      throw new UnsupportedSegmentError('A segment holds a node that is neither element nor text.')
    }
    const index = ++next
    return isWrap(child) ? { kind: 'wrap', index, node, parts: walk(child) } : { kind: 'void', index, node }
  })
  return walk(root)
}

/** Whether the segment has any text to translate. */
export function hasSegmentText<N extends SegmentNode>(parts: readonly SegmentPart<N>[], textOf: (node: N) => string): boolean {
  return parts.some(part => part.kind === 'text'
    ? textOf(part.node).trim() !== ''
    : part.kind === 'wrap' && hasSegmentText(part.parts, textOf))
}

/** The segment text the translation API receives: escaped text with markers, whitespace collapsed. */
export function serializeSegment<N extends SegmentNode>(parts: readonly SegmentPart<N>[], textOf: (node: N) => string): string {
  const write = (list: readonly SegmentPart<N>[]): string => list.map((part) => {
    if (part.kind === 'text') {
      return escapeSegmentText(textOf(part.node))
    }
    return part.kind === 'wrap' ? `<x${part.index}>${write(part.parts)}</x${part.index}>` : `<x${part.index}/>`
  }).join('')
  return write(parts).replace(/[ \t\n\r\f]+/g, ' ').trim()
}

/** Every marker element of a segment by its number. */
export function segmentMarkers<N extends SegmentNode>(parts: readonly SegmentPart<N>[]): Map<number, Exclude<SegmentPart<N>, { kind: 'text' }>> {
  const markers = new Map<number, Exclude<SegmentPart<N>, { kind: 'text' }>>()
  const visit = (list: readonly SegmentPart<N>[]): void => {
    for (const part of list) {
      if (part.kind === 'text') {
        continue
      }
      markers.set(part.index, part)
      if (part.kind === 'wrap') {
        visit(part.parts)
      }
    }
  }
  visit(parts)
  return markers
}
