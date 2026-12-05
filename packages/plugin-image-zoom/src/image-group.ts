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
const MAX_COLUMNS = MAX_IMAGE_GROUP_COLUMNS
const PROPS_TOKEN = 'image_group_props'
const PROPS_FENCE = '---'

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
    validate: params => params.trim().split(/\s+/, 1)[0] === CONTAINER_NAME,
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

  // A `---` block right after the opening line holds the settings as YAML,
  // the way Slidev and MDC components take props. It must claim the lines
  // before `hr` and setext headings would read the dashes.
  markdown.block.ruler.before('hr', 'kawapress:image-group-props', (state, startLine, endLine, silent) => {
    const last = state.tokens.at(-1)
    if (last?.type !== OPEN_TOKEN || readLine(state, startLine) !== PROPS_FENCE) {
      return false
    }
    let closeLine = startLine + 1
    while (closeLine < endLine && readLine(state, closeLine) !== PROPS_FENCE) {
      closeLine++
    }
    if (closeLine >= endLine) {
      return false
    }
    if (!silent) {
      const token = state.push(PROPS_TOKEN, '', 0)
      token.block = true
      token.hidden = true
      token.map = [startLine, closeLine + 1]
      token.content = state.getLines(startLine + 1, closeLine, state.blkIndent, false)
    }
    state.line = closeLine + 1
    return true
  })
  markdown.renderer.rules[PROPS_TOKEN] = () => ''

  markdown.core.ruler.after('inline', 'kawapress:image-group', (state) => {
    const groups: { open: Token, images: number, props?: string }[] = []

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
          const params = readParams(group.open.info, group.props)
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
      if (token.type === PROPS_TOKEN) {
        group.props = token.content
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
 * Reads the settings of one group. They are either words after the container
 * name or a YAML block, named like the props of `KawaImageGroup`:
 *
 * ```md
 * ::: image-group scroll loop cols=2
 *
 * ::: image-group
 * ---
 * layout: scroll
 * cols: 2
 * loop: true
 * ---
 * ```
 *
 * The YAML block takes one `key: value` per line (quotes optional, `#` starts
 * a comment). Each setting may appear once, and anything else fails the build,
 * so a typo never turns into a silently different gallery.
 */
function readParams(info: string, props: string | undefined): ImageGroupParams {
  const params: ImageGroupParams = { scroll: false }
  const words = info.trim().split(/\s+/).slice(1)
  const seen = new Set<string>()
  const fail = (detail: string): never => {
    throw new Error(
      `KawaPress image-group: ${detail}. Settings are "layout" (grid or scroll), "cols" (1 to ${MAX_COLUMNS}) and "loop" (true or false), written as words ("scroll loop cols=2") or as a YAML block between "---" lines.`,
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

  if (props !== undefined) {
    if (words.length > 0) {
      fail('use either words after "image-group" or a YAML block, not both')
    }
    for (const raw of props.split('\n')) {
      const line = raw.replace(/\s+#.*$/, '').trim()
      if (line === '' || line.startsWith('#')) {
        continue
      }
      const match = /^([a-z]+)\s*:\s*(\S.*)$/i.exec(line)
      if (!match) {
        fail(`cannot read the YAML line ${JSON.stringify(raw.trim())}`)
      }
      set(match![1], unquote(match![2].trim()))
    }
    return params
  }

  for (const word of words) {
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

function unquote(value: string): string {
  const quoted = /^(["'])(.*)\1$/.exec(value)
  return quoted ? quoted[2] : value
}

function readLine(
  state: { src: string, bMarks: number[], tShift: number[], eMarks: number[] },
  line: number,
): string {
  return state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]).trim()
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
