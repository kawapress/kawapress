import type { MarkdownItContainerOptions } from '@mdit/plugin-container'
import type { MarkdownExit, Token } from 'markdown-exit'
import { container } from '@mdit/plugin-container'
import type { ImageZoomLabels } from './labels'
import { useMarkdownItPlugin } from 'kawapress'
import { ENGLISH_IMAGE_ZOOM_LABELS } from './labels'

const CONTAINER_NAME = 'image-group'
const OPEN_TOKEN = `container_${CONTAINER_NAME}_open`
const CLOSE_TOKEN = `container_${CONTAINER_NAME}_close`
const META_KEY = 'kawapressImageGroup'
const GROUP_CLASS = 'kawa-image-group'
/** Most columns an author can ask for; wider rows make every image a thumbnail. */
const MAX_COLUMNS = 6

/** Columns a scrolling group shows at once when the author picks none. */
const DEFAULT_SCROLL_COLUMNS = 2

export interface InstallImageGroupOptions {
  /** Labels of the page being rendered, for the scroll buttons. */
  resolveLabels?: (path: string) => ImageZoomLabels
}

interface ImageGroupParams {
  columns?: number
  scroll: boolean
}

interface ImageGroupMeta {
  /** On the open token: the columns the row holds at most. */
  columns?: number
  /** On the open token: the row scrolls sideways instead of wrapping. */
  scroll?: boolean
  /** On an image token: it is one item of a group. */
  item?: boolean
}

/**
 * Lays the Markdown images between `::: image-group` and `:::` out in one
 * row that wraps on narrow screens:
 *
 * ```md
 * ::: image-group cols=3
 * ![Light](./light.png "Light theme")
 * ![Dark](./dark.png "Dark theme")
 * :::
 * ```
 *
 * Each image becomes a `<figure>` and its optional title its caption. The
 * row holds every image (six at most) unless `cols=N` caps it, and an image never shrinks
 * below a readable width, so the row wraps instead. Only images are allowed
 * inside, so a stray paragraph fails the build instead of breaking the grid.
 */
export function installImageGroup(
  markdown: MarkdownExit,
  groupOptions: InstallImageGroupOptions = {},
): void {
  const options: MarkdownItContainerOptions = {
    name: CONTAINER_NAME,
    validate: params => params.trim().split(/\s+/, 1)[0] === CONTAINER_NAME,
    openRender(tokens, index) {
      const meta = getImageGroupMeta(tokens[index])
      const columns = meta.columns ?? 1
      if (!meta.scroll) {
        return `<div class="${GROUP_CLASS}" style="--kawa-image-group-columns: ${columns}">\n`
      }
      return `<div class="${GROUP_CLASS} ${GROUP_CLASS}--scroll" style="--kawa-image-group-columns: ${columns}">\n`
        + `<div class="${GROUP_CLASS}__track" tabindex="0">\n`
    },
    closeRender(tokens, index, _renderOptions, env) {
      // The close token carries no meta, so find its open token.
      const open = findOpenToken(tokens, index)
      if (!open || !getImageGroupMeta(open).scroll) {
        return '</div>\n'
      }
      const path = (env as { path?: string } | undefined)?.path ?? '/'
      const labels = groupOptions.resolveLabels?.(path) ?? ENGLISH_IMAGE_ZOOM_LABELS
      const escape = markdown.utils.escapeHtml
      return '</div>\n'
        + `<button type="button" class="${GROUP_CLASS}__scroll ${GROUP_CLASS}__scroll--previous" aria-label="${escape(labels.previous)}" disabled>${CHEVRON_LEFT}</button>\n`
        + `<button type="button" class="${GROUP_CLASS}__scroll ${GROUP_CLASS}__scroll--next" aria-label="${escape(labels.next)}">${CHEVRON_RIGHT}</button>\n`
        + '</div>\n'
    },
  }
  useMarkdownItPlugin(markdown, container, options)

  markdown.core.ruler.after('inline', 'kawapress:image-group', (state) => {
    const groups: { open: Token, images: number, params: ImageGroupParams }[] = []

    for (const token of state.tokens) {
      if (token.type === OPEN_TOKEN) {
        groups.push({ open: token, images: 0, params: readParams(token.info) })
        continue
      }
      if (token.type === CLOSE_TOKEN) {
        const group = groups.pop()
        if (group) {
          if (group.images === 0) {
            throw new Error('KawaPress image-group needs at least one Markdown image.')
          }
          const meta = getImageGroupMeta(group.open)
          meta.scroll = group.params.scroll
          meta.columns = group.params.columns ?? (group.params.scroll
            ? Math.min(group.images, DEFAULT_SCROLL_COLUMNS)
            : Math.min(group.images, MAX_COLUMNS))
        }
        continue
      }

      const group = groups.at(-1)
      if (!group) {
        continue
      }
      if (token.type === 'paragraph_open' || token.type === 'paragraph_close') {
        // The images themselves are the grid items, so their paragraph goes.
        token.hidden = true
        continue
      }
      if (token.type !== 'inline') {
        throw new Error(
          `KawaPress image-group only accepts Markdown images, found ${JSON.stringify(token.type)}.`,
        )
      }
      token.children = keepImages(token.children ?? [])
      for (const image of token.children) {
        getImageGroupMeta(image).item = true
      }
      group.images += token.children.length
    }
  })

  const renderImage = markdown.renderer.rules.image
  markdown.renderer.rules.image = (tokens, index, renderOptions, env, renderer) => {
    const token = tokens[index]
    if (!getImageGroupMeta(token).item) {
      return renderImage
        ? renderImage(tokens, index, renderOptions, env, renderer)
        : renderer.renderToken(tokens, index, renderOptions)
    }

    // The title is shown under the image, so a hover tooltip would repeat it.
    const title = token.attrGet('title')?.trim()
    if (title !== undefined) {
      const attrs = token.attrs ?? []
      token.attrs = attrs.filter(([name]) => name !== 'title')
    }
    const caption = title
      ? `<figcaption class="${GROUP_CLASS}__caption">${markdown.utils.escapeHtml(title)}</figcaption>`
      : ''
    const wrap = (html: string): string => (
      `<figure class="${GROUP_CLASS}__item">${html}${caption}</figure>\n`
    )
    const html = renderImage
      ? renderImage(tokens, index, renderOptions, env, renderer)
      : renderer.renderToken(tokens, index, renderOptions)
    return typeof html === 'string' ? wrap(html) : html.then(wrap)
  }
}

/**
 * Reads the words after the container name: `scroll` and `cols=N`, each at
 * most once and in any order. Anything else fails the build.
 */
function readParams(info: string): ImageGroupParams {
  const params: ImageGroupParams = { scroll: false }
  const words = info.trim().split(/\s+/).slice(1)
  for (const word of words) {
    if (word === 'scroll' && !params.scroll) {
      params.scroll = true
      continue
    }
    const match = params.columns === undefined ? /^cols=(\d+)$/.exec(word) : null
    const columns = match ? Number(match[1]) : Number.NaN
    if (!Number.isInteger(columns) || columns < 1 || columns > MAX_COLUMNS) {
      throw new Error(
        `KawaPress image-group accepts only "scroll" and "cols=N" with N from 1 to ${MAX_COLUMNS}, found ${JSON.stringify(words.join(' '))}.`,
      )
    }
    params.columns = columns
  }
  return params
}

function findOpenToken(tokens: Token[], closeIndex: number): Token | undefined {
  let depth = 0
  for (let index = closeIndex - 1; index >= 0; index--) {
    const token = tokens[index]
    if (token.type === CLOSE_TOKEN) {
      depth++
    }
    else if (token.type === OPEN_TOKEN) {
      if (depth === 0) {
        return token
      }
      depth--
    }
  }
  return undefined
}

const ICON_ATTRS = 'viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"'
const CHEVRON_LEFT = `<svg ${ICON_ATTRS}><path d="m15 18-6-6 6-6"/></svg>`
const CHEVRON_RIGHT = `<svg ${ICON_ATTRS}><path d="m9 18 6-6-6-6"/></svg>`

/**
 * Drops the line breaks and spaces between images, which would otherwise
 * become stray text nodes in the grid, and rejects anything else.
 */
function keepImages(children: Token[]): Token[] {
  const images: Token[] = []
  for (const child of children) {
    if (child.type === 'image') {
      images.push(child)
      continue
    }
    if (
      child.type === 'softbreak'
      || child.type === 'hardbreak'
      || (child.type === 'text' && child.content.trim() === '')
    ) {
      continue
    }
    throw new Error(
      `KawaPress image-group only accepts Markdown images, found ${JSON.stringify(child.type === 'text' ? child.content : child.type)}.`,
    )
  }
  return images
}

function getImageGroupMeta(token: { meta: unknown }): ImageGroupMeta {
  const metadata = token.meta && typeof token.meta === 'object'
    ? token.meta as Record<string, unknown>
    : {}
  token.meta = metadata
  metadata[META_KEY] ??= {}
  return metadata[META_KEY] as ImageGroupMeta
}
