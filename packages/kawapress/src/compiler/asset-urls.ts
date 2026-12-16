import { join, posix } from 'node:path'
import { normalizePath } from 'vite'

/** Elements and attributes whose URL Vue's template compiler turns into an asset import. */
const ASSET_ELEMENTS = /<(?:img|video|source|image|use)\b[^>]*>/g
const ASSET_ATTRIBUTES = /(\s(?:src|poster|xlink:href|href)=")(\.{1,2}\/[^"]*)"/g
/** A URL relative to the file it is written in, which Vite imports as an asset. */
const RELATIVE_ASSET_URL = /^\.{1,2}\//

/** Where the local files behind asset URLs are. */
export interface AssetLocation {
  /** Directory relative URLs start from. Without it, relative URLs name no file. */
  directory?: string | undefined
  /** Absolute public directory, where root-absolute URLs are found. */
  publicDir?: string | undefined
}

/**
 * Points the relative asset URLs of rendered Markdown at the directory of the
 * file the Markdown came from, as `/@fs/` URLs. A page made from a file has no
 * file at its own module id, so the template compiler could not resolve
 * `./logo.png` against that id. Dev serves `/@fs/` URLs as they are and the
 * build imports them as assets.
 */
export function rewriteRelativeAssetUrls(html: string, directory: string): string {
  const base = normalizePath(directory)
  return html.replaceAll(ASSET_ELEMENTS, tag => tag.replaceAll(
    ASSET_ATTRIBUTES,
    (_match, attribute: string, url: string) => `${attribute}${toFsUrl(base, url)}"`,
  ))
}

/**
 * The local file an asset URL of a Markdown page loads: a relative URL
 * (`./` or `../`) starts at `location.directory`, a root-absolute URL is a
 * file of the public directory. The query and hash do not change the file.
 * Remote, protocol-relative, `data:` and bare URLs name no local file.
 * @returns The absolute path, which may not exist, or `undefined`.
 */
export function resolveLocalAssetFile(url: string, location: AssetLocation): string | undefined {
  const { path } = splitAssetUrl(url)
  if (RELATIVE_ASSET_URL.test(path)) {
    return location.directory === undefined
      ? undefined
      : join(location.directory, decodeUrlPath(path))
  }
  if (path.startsWith('/') && !path.startsWith('//')) {
    return location.publicDir === undefined
      ? undefined
      : join(location.publicDir, decodeUrlPath(path))
  }
  return undefined
}

function toFsUrl(directory: string, url: string): string {
  const { path, suffix } = splitAssetUrl(url)
  return `/@fs/${posix.join(directory, path).replace(/^\//, '')}${suffix}`
}

/** Splits the query and hash off an asset URL. */
function splitAssetUrl(url: string): { path: string, suffix: string } {
  const suffixStart = url.search(/[?#]/)
  return suffixStart === -1
    ? { path: url, suffix: '' }
    : { path: url.slice(0, suffixStart), suffix: url.slice(suffixStart) }
}

/** Markdown percent-encodes URLs, such as a space as `%20`; the file name has the plain character. */
function decodeUrlPath(path: string): string {
  try {
    return decodeURI(path)
  }
  catch {
    return path
  }
}
