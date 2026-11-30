import type { FrontmatterReport } from '../compiler/frontmatter-check'
import type { MarkdownPageLoader } from '../compiler/page-loader'
import { consola } from 'consola'
import { formatFrontmatterReport } from '../compiler/frontmatter-check'

/**
 * Reports the frontmatter of every page after the Vite build compiled all of
 * them. Likely typos are warnings; broken rules fail the build at the `error`
 * level.
 */
export function checkFrontmatter(
  pageLoader: MarkdownPageLoader,
  level: 'error' | 'warn' | false,
): void {
  if (level === false || !pageLoader.frontmatter) {
    return
  }
  reportFrontmatter(pageLoader.frontmatter.reports(), level)
}

export function reportFrontmatter(
  reports: readonly FrontmatterReport[],
  level: 'error' | 'warn',
): void {
  const issues: string[] = []
  for (const report of reports) {
    const formatted = formatFrontmatterReport(report)
    issues.push(...formatted.issues)
    for (const typo of formatted.typos) {
      consola.warn(`KawaPress: ${typo}`)
    }
  }
  if (issues.length === 0) {
    return
  }

  for (const line of issues) {
    if (level === 'error') {
      consola.error(line)
    }
    else {
      consola.warn(line)
    }
  }
  const pages = reports.filter(report => report.issues.length > 0).length
  const summary = `KawaPress: found ${issues.length} frontmatter ${issues.length === 1 ? 'problem' : 'problems'} in ${pages} ${pages === 1 ? 'page' : 'pages'}.`
  if (level === 'warn') {
    consola.warn(summary)
    return
  }
  throw new Error(
    `${summary} Fix the values listed above, or set \`frontmatter: { level: 'warn' }\` in kawapress.config.ts to keep building.`,
  )
}
