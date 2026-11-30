import type { FrontmatterIssue, FrontmatterRules, FrontmatterTypo } from '../core/frontmatter-schema'

/** The frontmatter problems of one page. */
export interface FrontmatterReport {
  /** Source path relative to srcDir, or the generated path of a plugin page. */
  sourcePath: string
  issues: (FrontmatterIssue & { line?: number })[]
  typos: (FrontmatterTypo & { line?: number })[]
}

export interface FrontmatterChecker {
  /**
   * Checks the frontmatter of one page and keeps the result until the page is
   * checked again. `source` is the Markdown text the frontmatter was read
   * from; it gives each problem a line number.
   */
  check: (
    page: { sourcePath: string, hasFile: boolean },
    source: string,
    frontmatter: Record<string, unknown>,
  ) => Promise<FrontmatterReport | undefined>
  /** Every page that has a problem, by source path. */
  reports: () => FrontmatterReport[]
}

export function createFrontmatterChecker(rules: FrontmatterRules): FrontmatterChecker {
  const reports = new Map<string, FrontmatterReport>()
  return {
    async check(page, source, frontmatter) {
      const { issues, typos } = await rules.check(frontmatter)
      if (issues.length === 0 && typos.length === 0) {
        reports.delete(page.sourcePath)
        return undefined
      }
      const lineOf = (key: string | number | undefined): number | undefined => (
        page.hasFile && typeof key === 'string' ? findKeyLine(source, key) : undefined
      )
      const report: FrontmatterReport = {
        sourcePath: page.sourcePath,
        issues: issues.map(issue => withLine(issue, lineOf(issue.path[0]))),
        typos: typos.map(typo => withLine(typo, lineOf(typo.key))),
      }
      reports.set(page.sourcePath, report)
      return report
    },
    reports: () => [...reports.values()].sort((left, right) => (
      left.sourcePath.localeCompare(right.sourcePath)
    )),
  }
}

function withLine<T extends object>(value: T, line: number | undefined): T & { line?: number } {
  return line === undefined ? value : { ...value, line }
}

/**
 * The 1-based line of a top-level frontmatter key, for YAML (`key:`) and for
 * JSON (`"key":`) frontmatter. Only the frontmatter block is searched.
 */
export function findKeyLine(source: string, key: string): number | undefined {
  const lines = source.replace(/^\uFEFF/, '').split(/\r?\n/)
  const json = lines[0]?.startsWith('{')
  if (!json && lines[0]?.trim() !== '---') {
    return undefined
  }
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = json
    ? new RegExp(`^\\s*\\{?\\s*"${escaped}"\\s*:`)
    : new RegExp(`^(["']?)${escaped}\\1\\s*:`)
  for (let index = json ? 0 : 1; index < lines.length; index++) {
    const line = lines[index]!
    if (!json && line.trim() === '---') {
      return undefined
    }
    if (pattern.test(line)) {
      return index + 1
    }
  }
  return undefined
}

/** `hero.actions[0].link` */
export function formatFrontmatterPath(path: readonly (string | number)[]): string {
  return path.reduce<string>((text, segment) => (
    typeof segment === 'number'
      ? `${text}[${segment}]`
      : text === '' ? segment : `${text}.${segment}`
  ), '')
}

/** One line per problem, such as `/guide/intro.md:3 sidebar must be true or false, ...`. */
export function formatFrontmatterReport(report: FrontmatterReport): { issues: string[], typos: string[] } {
  const where = (line: number | undefined) => (
    line === undefined ? report.sourcePath : `${report.sourcePath}:${line}`
  )
  return {
    issues: report.issues.map((issue) => {
      const field = issue.path.length === 0 ? 'frontmatter' : `\`${formatFrontmatterPath(issue.path)}\``
      return `${where(issue.line)} ${field} ${issue.message} (rule from ${issue.owner})`
    }),
    typos: report.typos.map(typo => (
      `${where(typo.line)} unknown frontmatter key \`${typo.key}\`; did you mean \`${typo.suggestion}\`?`
    )),
  }
}
