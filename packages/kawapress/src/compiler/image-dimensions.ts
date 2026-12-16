import type { MarkdownExit, Token } from 'markdown-exit'
import type { AssetLocation } from './asset-urls'
import { closeSync, fstatSync, openSync, readSync, statSync } from 'node:fs'
import { imageSize } from 'image-size'
import { resolveLocalAssetFile } from './asset-urls'

/** `image-size` finds the dimensions of every supported format within this many leading bytes. */
const HEADER_BYTES = 512 * 1024

/** What the image dimension rule reads from and writes to the render env. */
export interface ImageDimensionsEnv {
  /** Directory relative image URLs of the page start from. */
  assetDirectory?: string
  /** Local image files the page shows, filled while parsing. */
  imageFiles?: Set<string>
}

export interface ImageDimensions {
  width: number
  height: number
}

interface CachedDimensions {
  stamp: string
  dimensions: ImageDimensions | undefined
}

const cache = new Map<string, CachedDimensions>()

/**
 * Gives every Markdown image whose URL names a local file its `width` and
 * `height`, so the browser reserves the image's box before it downloads.
 * Images that already have either attribute keep what they have; raw HTML
 * `<img>` tags are not Markdown image tokens and are never touched. Each
 * existing file is recorded in `env.imageFiles`, so the page can be compiled
 * again when the image changes.
 */
export function installImageDimensions(md: MarkdownExit, options: { publicDir?: string | undefined }): void {
  md.core.ruler.push('kawapress:image-dimensions', (state) => {
    const env = state.env as ImageDimensionsEnv
    const location: AssetLocation = { directory: env.assetDirectory, publicDir: options.publicDir }
    for (const token of state.tokens) {
      for (const child of token.children ?? []) {
        if (child.type === 'image') {
          sizeImage(child, location, env)
        }
      }
    }
  })
}

function sizeImage(token: Token, location: AssetLocation, env: ImageDimensionsEnv): void {
  const src = token.attrGet('src')
  if (!src || token.attrIndex('width') >= 0 || token.attrIndex('height') >= 0) {
    return
  }
  const file = resolveLocalAssetFile(src, location)
  const stamp = file === undefined ? undefined : readFileStamp(file)
  if (file === undefined || stamp === undefined) {
    return
  }
  ;(env.imageFiles ??= new Set()).add(file)
  const dimensions = readImageDimensions(file, stamp)
  if (dimensions) {
    token.attrSet('width', String(dimensions.width))
    token.attrSet('height', String(dimensions.height))
  }
}

/**
 * Size and modification time of a file, which change whenever the file is
 * replaced. `undefined` when there is no such file.
 */
export function readFileStamp(file: string): string | undefined {
  try {
    const stats = statSync(file)
    return stats.isFile() ? `${stats.mtimeMs}:${stats.size}` : undefined
  }
  catch {
    return undefined
  }
}

/**
 * Display dimensions of an image file, read from its header and cached by path
 * and stamp. `undefined` for a format `image-size` does not know and for an
 * SVG with neither `width`/`height` nor a `viewBox`.
 */
export function readImageDimensions(file: string, stamp = readFileStamp(file)): ImageDimensions | undefined {
  if (stamp === undefined) {
    return undefined
  }
  const cached = cache.get(file)
  if (cached?.stamp === stamp) {
    return cached.dimensions
  }
  const dimensions = measure(file)
  cache.set(file, { stamp, dimensions })
  return dimensions
}

function measure(file: string): ImageDimensions | undefined {
  let size: ReturnType<typeof imageSize>
  try {
    size = imageSize(readHeader(file))
  }
  catch {
    return undefined
  }
  const { width, height, orientation } = size
  if (!isPixelCount(width) || !isPixelCount(height)) {
    return undefined
  }
  // EXIF orientations 5 to 8 turn the photo a quarter, and browsers show it turned.
  return orientation !== undefined && orientation >= 5
    ? { width: height, height: width }
    : { width, height }
}

function isPixelCount(value: number | undefined): value is number {
  return value !== undefined && Number.isInteger(value) && value > 0
}

function readHeader(file: string): Uint8Array {
  const descriptor = openSync(file, 'r')
  try {
    const buffer = new Uint8Array(Math.min(fstatSync(descriptor).size, HEADER_BYTES))
    const length = readSync(descriptor, buffer, 0, buffer.length, 0)
    return buffer.subarray(0, length)
  }
  finally {
    closeSync(descriptor)
  }
}
