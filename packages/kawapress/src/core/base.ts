const EXTERNAL_URL_RE = /^(?:[a-z][a-z\d+.-]*:)?\/\//i

export function normalizeBase(base = '/'): string {
  if (!base.startsWith('/')) {
    throw new Error(
      `KawaPress: base must start with "/", got ${JSON.stringify(base)}.`,
    )
  }

  const normalized = `/${base.split('/').filter(Boolean).join('/')}`
  return normalized === '/' ? '/' : `${normalized}/`
}

/**
 * Prefixes a site path with the site `base`. External URLs and `#` anchors are returned as they are.
 * @param path - The site path, for example `/guide/start`.
 * @param base - The site `base`, for example `/docs/`.
 * @returns The path under the base.
 * @category Routing
 * @example
 * ```ts
 * import { withBase } from 'kawapress'
 *
 * const href = withBase('/guide/start', '/docs/')
 * //    ^?
 * ```
 */
export function withBase(path: string, base: string): string {
  if (EXTERNAL_URL_RE.test(path) || path.startsWith('#')) {
    return path
  }

  const normalizedBase = normalizeBase(base)
  if (normalizedBase === '/') {
    return path.startsWith('/') ? path : `/${path}`
  }

  const baseWithoutSlash = normalizedBase.slice(0, -1)
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${baseWithoutSlash}${normalizedPath}`
}

export function decodeUrlPathname(pathname: string): string {
  try {
    return decodeURI(pathname)
  }
  catch {
    return pathname
  }
}

/**
 * Takes the site `base` off a path, or returns `undefined` when the path is not under it.
 * @param path - The path, for example `/docs/guide/start`.
 * @param base - The site `base`, for example `/docs/`.
 * @returns The site path, for example `/guide/start`.
 * @category Routing
 * @example
 * ```ts
 * import { withoutBase } from 'kawapress'
 *
 * const route = withoutBase('/docs/guide/start', '/docs/')
 * //    ^?
 * ```
 */
export function withoutBase(path: string, base: string): string | undefined {
  const normalizedBase = normalizeBase(base)
  if (normalizedBase === '/') {
    return path
  }

  const baseWithoutSlash = normalizedBase.slice(0, -1)
  if (path === baseWithoutSlash || path === normalizedBase) {
    return '/'
  }
  if (path.startsWith(normalizedBase)) {
    return `/${path.slice(normalizedBase.length)}`
  }
}
