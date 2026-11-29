import type { PluginPageContent } from 'kawapress'
import type { ApiDiff, ChangedSymbol } from '../snapshot/diff'
import type { PackageHistory } from '../snapshot/history'
import type { SnapshotSymbol } from '../snapshot/snapshot'
import type { ApiLabels } from './labels'
import type { ApiLinks } from './routes'
import { isEmptyDiff } from '../snapshot/diff'
import { releasesOf } from '../snapshot/history'
import { codeBlock } from './markdown'
import { splitSymbolId } from './routes'

/** The API changes page: per package, per release, newest first. */
export function renderChangesPage(
  histories: readonly PackageHistory[],
  labels: ApiLabels,
  links: ApiLinks,
): PluginPageContent {
  const sections: string[] = [`# ${labels.changes}`]
  let any = false
  for (const history of histories) {
    const releases = releasesOf(history).filter(release => !isEmptyDiff(release.diff))
    if (releases.length === 0) {
      continue
    }
    any = true
    sections.push(`## ${history.package}`)
    for (const release of releases) {
      sections.push(`### ${release.version}`, ...renderDiff(release.diff, labels, links))
    }
  }
  if (!any) {
    sections.push(labels.noChanges)
  }
  return { markdown: `${sections.join('\n\n')}\n`, frontmatter: { title: labels.changes } }
}

function renderDiff(diff: ApiDiff, labels: ApiLabels, links: ApiLinks): string[] {
  const sections: string[] = []
  if (diff.added.length > 0) {
    sections.push(`#### ${labels.added}`, symbolList(diff.added, links))
  }
  if (diff.changed.length > 0) {
    sections.push(`#### ${labels.changed}`, ...diff.changed.flatMap(change => changedBlock(change, links)))
  }
  if (diff.deprecated.length > 0) {
    sections.push(`#### ${labels.deprecatedChange}`, symbolList(diff.deprecated, links))
  }
  if (diff.removed.length > 0) {
    sections.push(`#### ${labels.removed}`, symbolList(diff.removed, undefined))
  }
  return sections
}

/** Names link to the detail page; a removed symbol has none. */
function symbolList(symbols: readonly SnapshotSymbol[], links: ApiLinks | undefined): string {
  return symbols.map(symbol => `- ${symbolName(symbol.id, links)}`).join('\n')
}

function changedBlock(change: ChangedSymbol, links: ApiLinks): string[] {
  const lines = change.changes.flatMap(item => [
    ...(item.before === undefined ? [] : item.before.split('\n').map(line => `- ${line}`)),
    ...(item.after === undefined ? [] : item.after.split('\n').map(line => `+ ${line}`)),
  ])
  return [`- ${symbolName(change.id, links)}`, codeBlock(lines.join('\n'), 'diff')]
}

function symbolName(id: string, links: ApiLinks | undefined): string {
  const name = splitSymbolId(id)?.name ?? id
  const href = links?.symbol(id)
  return href ? `[\`${name}\`](${href})` : `\`${name}\``
}
