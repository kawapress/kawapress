import type { SegmentToken, TranslatedSegments } from './translation'
import type { SegmentPart } from './translation-segments'
import { SEGMENT_ATTRIBUTE, TITLE_SEGMENT, tokenizeSegment, unescapeSegmentText } from './translation'
import { segmentMarkers, UnsupportedSegmentError, walkSegment } from './translation-segments'

/** Attribute set on a segment while it shows a translation; the stylesheet fades it in. */
export const SEGMENT_STATE_ATTRIBUTE = 'data-iori-seg-state'

interface ShownSegment {
  element: Element
  text: string
  /** The original children, with a comment where each kept element was. */
  originals: Node[]
  /** Kept elements, moved into the translation, and the comment that holds their original place. */
  moved: Array<[place: Comment, node: Node]>
}

type Marker = Exclude<SegmentPart<Node>, { kind: 'text' }>

/** Whether the tokens use every marker of the segment once, of the right kind, properly nested. */
function fits(tokens: readonly SegmentToken[], markers: ReadonlyMap<number, Marker>): boolean {
  const used = new Set<number>()
  const open: number[] = []
  for (const token of tokens) {
    if (token.type === 'text') {
      continue
    }
    const marker = markers.get(token.index)
    if (!marker || (marker.kind === 'void') !== (token.type === 'void')) {
      return false
    }
    if (token.type === 'close') {
      if (open.pop() !== token.index) {
        return false
      }
      continue
    }
    if (used.has(token.index)) {
      return false
    }
    used.add(token.index)
    if (token.type === 'open') {
      open.push(token.index)
    }
  }
  return open.length === 0 && used.size === markers.size
}

/**
 * Puts translated text into the segments of a post body in place, and puts
 * the original back. Elements a segment keeps whole, such as inline code or a
 * component, are moved rather than copied, so they keep working.
 */
export class SegmentTranslator {
  readonly #root: () => Element | null | undefined
  readonly #shown = new Map<string, ShownSegment>()

  constructor(root: () => Element | null | undefined) {
    this.#root = root
  }

  /** Shows every segment of `segments` not shown with that text yet. Segments that do not fit stay original. */
  apply(segments: TranslatedSegments): void {
    const root = this.#root()
    if (!root) {
      return
    }
    for (const [id, text] of Object.entries(segments)) {
      if (id === TITLE_SEGMENT || this.#shown.get(id)?.text === text) {
        continue
      }
      this.#restoreOne(id)
      const element = root.querySelector(`[${SEGMENT_ATTRIBUTE}="${CSS.escape(id)}"]`)
      const shown = element && this.#show(element, text)
      if (shown) {
        this.#shown.set(id, shown)
      }
    }
  }

  /** Puts every segment back to the original. */
  restore(): void {
    for (const id of [...this.#shown.keys()]) {
      this.#restoreOne(id)
    }
  }

  #restoreOne(id: string): void {
    const shown = this.#shown.get(id)
    if (!shown) {
      return
    }
    this.#shown.delete(id)
    shown.element.replaceChildren(...shown.originals)
    for (const [place, node] of shown.moved) {
      place.replaceWith(node)
    }
    shown.element.removeAttribute(SEGMENT_STATE_ATTRIBUTE)
  }

  #show(element: Element, text: string): ShownSegment | undefined {
    let markers: Map<number, Marker>
    try {
      markers = segmentMarkers(walkSegment<Node>(element))
    }
    catch (error) {
      if (error instanceof UnsupportedSegmentError) {
        return undefined
      }
      throw error
    }
    const tokens = tokenizeSegment(text)
    if (!fits(tokens, markers)) {
      return undefined
    }

    const document = element.ownerDocument
    const moved: ShownSegment['moved'] = []
    for (const marker of markers.values()) {
      if (marker.kind === 'void') {
        const place = document.createComment('')
        marker.node.parentNode!.insertBefore(place, marker.node)
        moved.push([place, marker.node])
      }
    }

    const fragment = document.createDocumentFragment()
    const stack: ParentNode[] = [fragment]
    for (const token of tokens) {
      const parent = stack.at(-1)!
      if (token.type === 'text') {
        parent.append(document.createTextNode(unescapeSegmentText(token.text)))
      }
      else if (token.type === 'void') {
        parent.append(markers.get(token.index)!.node)
      }
      else if (token.type === 'open') {
        const copy = markers.get(token.index)!.node.cloneNode(false) as Element
        parent.append(copy)
        stack.push(copy)
      }
      else {
        stack.pop()
      }
    }

    // Read after the kept elements moved out, so the originals hold their places instead.
    const originals = Array.from(element.childNodes)
    element.replaceChildren(fragment)
    element.setAttribute(SEGMENT_STATE_ATTRIBUTE, 'translated')
    return { element, text, originals, moved }
  }
}
