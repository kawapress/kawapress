import type { MarkdownItContainerOptions } from '@mdit/plugin-container'
import type { MarkdownExit, Token } from 'markdown-exit'
import { container } from '@mdit/plugin-container'
import { useMarkdownItPlugin } from 'kawapress'

const CONTAINER_NAME = 'image-group'
const OPEN_TOKEN = `container_${CONTAINER_NAME}_open`
const CLOSE_TOKEN = `container_${CONTAINER_NAME}_close`
const META_KEY = 'kawapressImageGroup'
const GROUP_CLASS = 'kawa-image-group'
/** Most columns an author can ask for; wider rows make every image a thumbnail. */
const MAX_COLUMNS = 6

interface ImageGroupMeta {
  /** On the open token: the columns the row holds at most. */
  columns?: number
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
export function installImageGroup(markdown: MarkdownExit): void {
  const options: MarkdownItContainerOptions = {
    name: CONTAINER_NAME,
    validate: params => params.trim().split(/\s+/, 1)[0] === CONTAINER_NAME,
    openRender(tokens, index) {
      const columns = getImageGroupMeta(tokens[index]).columns ?? 1
      return `<div class="${GROUP_CLASS}" style="--kawa-image-group-columns: ${columns}">\n`
    },
    closeRender: () => '</div>\n',
  }
  useMarkdownItPlugin(markdown, container, options)

  markdown.core.ruler.after('inline', 'kawapress:image-group', (state) => {
    const groups: { open: Token, images: number, columns?: number }[] = []

    for (const token of state.tokens) {
      if (token.type === OPEN_TOKEN) {
        groups.push({ open: token, images: 0, columns: readColumns(token.info) })
        continue
      }
      if (token.type === CLOSE_TOKEN) {
        const group = groups.pop()
        if (group) {
          if (group.images === 0) {
            throw new Error('KawaPress image-group needs at least one Markdown image.')
          }
          getImageGroupMeta(group.open).columns = group.columns
            ?? Math.min(group.images, MAX_COLUMNS)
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

/** Reads `cols=N` after the container name; nothing else may follow it. */
function readColumns(info: string): number | undefined {
  const params = info.trim().split(/\s+/).slice(1)
  if (params.length === 0) {
    return undefined
  }
  const match = params.length === 1 ? /^cols=(\d+)$/.exec(params[0]) : null
  const columns = match ? Number(match[1]) : Number.NaN
  if (!Number.isInteger(columns) || columns < 1 || columns > MAX_COLUMNS) {
    throw new Error(
      `KawaPress image-group accepts only "cols=N" with N from 1 to ${MAX_COLUMNS}, found ${JSON.stringify(params.join(' '))}.`,
    )
  }
  return columns
}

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
