import type { MarkdownItContainerOptions } from '@mdit/plugin-container'
import type { MarkdownExit, Token } from 'markdown-exit'
import { container } from '@mdit/plugin-container'
import { useMarkdownItPlugin } from 'kawapress'
import { DEFAULT_SCROLL_COLUMNS, MAX_IMAGE_GROUP_COLUMNS } from './image-group-context'

const CONTAINER_NAME = 'image-group'
const OPEN_TOKEN = `container_${CONTAINER_NAME}_open`
const CLOSE_TOKEN = `container_${CONTAINER_NAME}_close`
const META_KEY = 'kawapressImageGroup'
const GROUP_CLASS = 'kawa-image-group'
const COMPONENT_NAME = 'KawaImageGroup'
/** The container name, then nothing, whitespace or MDC attributes in braces. */
const NAME_RE = new RegExp(`^${CONTAINER_NAME}(?:$|\\s|\\{)`)
/** One MDC attribute: `key`, `key=value`, `key="value"`, or `:key="value"`. */
const ATTR_RE = /:?([a-z]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s"'}]+)))?/iy
const MAX_COLUMNS = MAX_IMAGE_GROUP_COLUMNS

interface ImageGroupParams {
  columns?: number
  scroll: boolean
  loop?: boolean
}

interface ImageGroupMeta {
  /** On the open token: the columns the row holds at most. */
  columns?: number
  /** On the open token: the row scrolls sideways instead of wrapping. */
  scroll?: boolean
  /** On the open token: the zoom dialog wraps around; unset means the site default. */
  loop?: boolean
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
 * The container renders the runtime `KawaImageGroup` component, with each
 * image as a `<figure>` in its default slot and its optional title as the
 * caption. The row holds every image (six at most) unless `cols=N` caps it,
 * and an image never shrinks below a readable width, so the row wraps
 * instead. `scroll` keeps the images in one row to swipe through, and `loop`
 * lets the zoom dialog wrap from the last image to the first. Only images
 * are allowed inside, so a stray paragraph fails the build instead of
 * breaking the grid.
 */
export function installImageGroup(markdown: MarkdownExit): void {
  const options: MarkdownItContainerOptions = {
    name: CONTAINER_NAME,
    validate: params => NAME_RE.test(params.trim()),
    openRender(tokens, index) {
      const meta = getImageGroupMeta(tokens[index])
      const attrs = [
        meta.scroll ? ' layout="scroll"' : '',
        ` :cols="${meta.columns ?? 1}"`,
        meta.loop === undefined ? '' : ` :loop="${meta.loop}"`,
      ].join('')
      return `<${COMPONENT_NAME}${attrs}>\n`
    },
    closeRender: () => `</${COMPONENT_NAME}>\n`,
  }
  useMarkdownItPlugin(markdown, container, options)

  markdown.core.ruler.after('inline', 'kawapress:image-group', (state) => {
    const groups: { open: Token, images: number }[] = []

    for (const token of state.tokens) {
      if (token.type === OPEN_TOKEN) {
        groups.push({ open: token, images: 0 })
        continue
      }
      if (token.type === CLOSE_TOKEN) {
        const group = groups.pop()
        if (group) {
          if (group.images === 0) {
            throw new Error('KawaPress image-group needs at least one Markdown image.')
          }
          const params = readParams(group.open.info)
          const meta = getImageGroupMeta(group.open)
          meta.scroll = params.scroll
          meta.loop = params.loop
          meta.columns = params.columns ?? (params.scroll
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
 * Reads the settings of one group. They are either MDC attributes in braces
 * right after the name, as Slidev and Nuxt Content write component props, or
 * short words after it:
 *
 * ```md
 * ::: image-group{layout="scroll" :cols="2" loop}
 * ::: image-group scroll cols=2 loop
 * ```
 *
 * A `:` in front of a key marks a value that is not a string, as in MDC; both
 * `cols="2"` and `:cols="2"` are accepted, and a bare `loop` means true. Each
 * setting may appear once, and anything else fails the build, so a typo never
 * turns into a silently different gallery.
 */
function readParams(info: string): ImageGroupParams {
  const params: ImageGroupParams = { scroll: false }
  const source = info.trim().slice(CONTAINER_NAME.length)
  const seen = new Set<string>()
  const fail = (detail: string): never => {
    throw new Error(
      `KawaPress image-group: ${detail}. Settings are "layout" (grid or scroll), "cols" (1 to ${MAX_COLUMNS}) and "loop" (true or false), written as attributes ("image-group{layout=\"scroll\" :cols=\"2\" loop}") or as words ("image-group scroll cols=2 loop").`,
    )
  }
  const set = (key: string, value: string | undefined): void => {
    if (seen.has(key)) {
      fail(`"${key}" is set twice`)
    }
    seen.add(key)
    if (key === 'layout') {
      if (value !== 'grid' && value !== 'scroll') {
        fail(`layout must be "grid" or "scroll", found ${JSON.stringify(value ?? '')}`)
      }
      params.scroll = value === 'scroll'
    }
    else if (key === 'cols') {
      const columns = value !== undefined && /^\d+$/.test(value) ? Number(value) : Number.NaN
      if (!(columns >= 1 && columns <= MAX_COLUMNS)) {
        fail(`cols must be a whole number from 1 to ${MAX_COLUMNS}, found ${JSON.stringify(value ?? '')}`)
      }
      params.columns = columns
    }
    else if (key === 'loop') {
      if (value !== undefined && value !== 'true' && value !== 'false') {
        fail(`loop must be true or false, found ${JSON.stringify(value)}`)
      }
      params.loop = value !== 'false'
    }
    else {
      fail(`unknown setting ${JSON.stringify(key)}`)
    }
  }

  if (source.startsWith('{')) {
    const close = source.indexOf('}')
    if (close < 0 || source.slice(close + 1).trim() !== '') {
      fail('attributes must be one {...} block right after "image-group" with nothing after it')
    }
    const body = source.slice(1, close)
    let index = 0
    while (true) {
      while (index < body.length && /\s/.test(body[index])) {
        index++
      }
      if (index >= body.length) {
        break
      }
      ATTR_RE.lastIndex = index
      const match = ATTR_RE.exec(body)
      const end = match ? ATTR_RE.lastIndex : index
      if (!match || (end < body.length && !/\s/.test(body[end]))) {
        fail(`cannot read ${JSON.stringify(body.slice(index).split(/\s/, 1)[0])}`)
      }
      const [, key, double, single, bare] = match!
      set(key, double ?? single ?? bare)
      index = end
    }
    return params
  }

  for (const word of source.split(/\s+/).filter(Boolean)) {
    if (word.includes('{') || word.includes('}')) {
      fail('attributes go in braces right after the name, as in "image-group{loop}"')
    }
    if (word === 'scroll') {
      set('layout', 'scroll')
      continue
    }
    const [key, value] = word.split('=', 2) as [string, string | undefined]
    if (key !== 'loop' && key !== 'cols') {
      fail(`unknown word ${JSON.stringify(word)}`)
    }
    set(key, value)
  }
  return params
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
