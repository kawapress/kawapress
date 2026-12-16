/**
 * Address of the Markdown copy of a page, the file the SSG-MD build writes
 * next to its HTML: `/guide/intro` → `/guide/intro.md`, a folder index or a
 * locale home → `index.md` inside it. `routePath` has no base; the result has.
 */
export function markdownUrl(routePath: string, locale: string, base: string): string {
  let path: string
  if (routePath === '/') {
    path = '/index.md'
  }
  else if (locale !== 'root' && routePath === `/${locale}`) {
    path = `/${locale}/index.md`
  }
  else if (routePath.endsWith('/')) {
    path = `${routePath}index.md`
  }
  else {
    path = `${routePath}.md`
  }

  return base === '/'
    ? path
    : `${base.replace(/\/$/, '')}${path}`
}
