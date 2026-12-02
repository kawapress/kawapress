import type { LighthouseScore } from './measure-lighthouse.ts'
import type { AssetSize, PageSizeResult } from './measure-size.ts'
import type { SiteKind } from './sites.ts'
import { SITE_LABELS } from './sites.ts'

export interface EnvironmentInfo {
  cpuModel: string
  cores: number
  memoryGiB: number
  os: string
  nodeVersion: string
}

export interface ToolInfo {
  version: string
  /** How the benchmark installed it, for example `npm vitepress@1.6.4`. */
  source: string
}

export interface ToolVersions {
  /** Every compared generator, as installed for this run. */
  generators: Partial<Record<SiteKind, ToolInfo>>
  /** Commit of the checkout that ran the benchmark (and that KawaPress was packed from, when local). */
  kawapressGitSha: string
  lighthouseVersion?: string
}

export interface Measurement {
  /** Duration of every run in milliseconds, in run order. */
  runsMs: number[]
  medianMs: number
}

export interface DevMeasurement {
  /** Until a headless browser shows the home page heading. */
  contentVisible: Measurement
  /** Until the first HTML response for the home page. */
  firstHtml: Measurement
}

export interface SizeAssets {
  home: PageSizeResult
  guide: PageSizeResult
}

/** What the browser needs on the built site: taking over the HTML and the next page. */
export interface PageLoads {
  /** Until Vue mounted the app of the served document. */
  hydration: Measurement
  /** Until the page of a clicked sidebar link was on screen. */
  clientNavigation: Measurement
}

export interface SizeResult {
  /** Number of guide pages; the home page is additional. */
  size: number
  build: PerTool<Measurement>
  dev: PerTool<DevMeasurement>
  browser: PerTool<PageLoads>
  assets: PerTool<SizeAssets>
  lighthouse?: PerTool<LighthouseScore>
}

/** One value per compared tool; only the tools of `settings.tools` are present. */
export type PerTool<T> = Partial<Record<SiteKind, T>>

export interface BenchReport {
  generatedAt: string
  environment: EnvironmentInfo
  tools: ToolVersions
  settings: {
    sizes: number[]
    runs: number
    lighthouse: boolean
    /** Compared tools in column order; KawaPress first. */
    tools: SiteKind[]
  }
  results: SizeResult[]
}

const DEFAULT_CAPABILITIES: ({ capability: string } & Record<SiteKind, string>)[] = [
  {
    capability: 'Local search',
    kawapress: 'on, built into the preset',
    vitepress: 'on, local provider set in the fixture config',
    vuesho: 'on, MiniSearch from the recommended preset',
  },
  {
    capability: 'LLM artifacts',
    kawapress: 'on, `llms.txt`, `llms-full.txt` and one `.md` per page',
    vitepress: 'none',
    vuesho: 'on, `llms.txt`, `llms-full.txt` and one `.md` per page',
  },
  {
    capability: 'Sitemap',
    kawapress: 'off, needs `sitemap.hostname`',
    vitepress: 'off, needs `sitemap.hostname`',
    vuesho: 'off, needs a base URL',
  },
  {
    capability: 'OG images',
    kawapress: 'none',
    vitepress: 'none',
    vuesho: 'left out: `create-vuesho` adds its OG image plugin, the other sites generate none',
  },
  {
    capability: 'Markdown extras',
    kawapress: 'containers, GitHub alerts, code groups, Shiki with twoslash',
    vitepress: 'containers, code groups, Shiki',
    vuesho: 'code tabs, Shiki, links checked during the build',
  },
  {
    capability: 'Home page',
    kawapress: 'hero layout',
    vitepress: 'hero layout',
    vuesho: 'plain page with the same title and text, Vuesho has no hero layout',
  },
  {
    capability: 'Theme',
    kawapress: 'nagi preset, overlayscrollbars sidebar',
    vitepress: 'default theme',
    vuesho: 'default UI, sidebar built from the file tree',
  },
]

/** Median of the given numbers; returns 0 for an empty list. */
export function median(values: readonly number[]): number {
  if (values.length === 0) {
    return 0
  }
  const sorted = [...values].sort((left, right) => left - right)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[middle - 1]! + sorted[middle]!) / 2
    : sorted[middle]!
}

export function summarizeRuns(runsMs: readonly number[]): Measurement {
  return { runsMs: [...runsMs], medianMs: median(runsMs) }
}

/** Render a duration, for example `812 ms` or `1.42 s`. */
export function formatDuration(milliseconds: number): string {
  return milliseconds < 1000
    ? `${milliseconds.toFixed(0)} ms`
    : `${(milliseconds / 1000).toFixed(2)} s`
}

/** Render a byte count in kB with one decimal. */
export function formatBytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`
}

/** Relative difference of KawaPress against another tool, in percent. */
export function formatDelta(kawapress: number, other: number): string {
  if (other === 0) {
    return 'n/a'
  }
  const percent = ((kawapress - other) / other) * 100
  const sign = percent > 0 ? '+' : ''
  return `${sign}${percent.toFixed(1)}%`
}

export function formatRuns(runsMs: readonly number[]): string {
  return runsMs.map(run => formatDuration(run)).join(', ')
}

/** Render a byte count, staying in bytes below 1 kB so a per-page cost stays readable. */
export function formatByteCount(bytes: number): string {
  return Math.abs(bytes) < 1024 ? `${bytes.toFixed(1)} B` : formatBytes(bytes)
}

/**
 * Bytes one extra page adds: the difference between the largest and the smallest
 * measured size, divided by the page difference. `undefined` when fewer than two
 * distinct sizes were measured, because one size cannot show growth.
 */
export function perExtraPage(
  values: readonly { size: number, bytes: number }[],
): number | undefined {
  const sorted = [...values].sort((left, right) => left.size - right.size)
  const smallest = sorted[0]
  const largest = sorted[sorted.length - 1]
  if (sorted.length < 2 || !smallest || !largest) {
    return undefined
  }
  const pages = largest.size - smallest.size
  if (pages <= 0) {
    return undefined
  }
  return (largest.bytes - smallest.bytes) / pages
}

function formatAssetSize(size: AssetSize): string {
  return `${formatBytes(size.raw)} / ${formatBytes(size.gzip)} / ${formatBytes(size.brotli)}`
}

/**
 * HTML and JS of the guide page, the part of a page that grows with the page count:
 * every generator ships a page manifest next to the page itself.
 */
function guideHtmlAndJsGzip(result: SizeResult, kind: SiteKind): number {
  const { html, js } = result.assets[kind]!.guide
  return html.gzip + js.gzip
}

function table(header: readonly string[], rows: readonly (readonly string[])[]): string[] {
  return [
    `| ${header.join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map(row => `| ${row.join(' | ')} |`),
  ]
}

/** The tools KawaPress is compared against, in column order. */
function competitorsOf(tools: readonly SiteKind[]): SiteKind[] {
  return tools.filter(kind => kind !== 'kawapress')
}

function comparisonHeader(tools: readonly SiteKind[]): string[] {
  return [
    'Metric',
    ...tools.map(kind => SITE_LABELS[kind]),
    ...competitorsOf(tools).map(kind => `Δ vs ${SITE_LABELS[kind]}`),
  ]
}

/** One row: a cell per tool, then the KawaPress delta against each competitor. */
function comparisonRow<T>(
  label: string,
  tools: readonly SiteKind[],
  values: PerTool<T>,
  format: (value: T) => string,
  deltaOf?: (value: T) => number,
): string[] {
  const kawapress = values.kawapress!
  return [
    label,
    ...tools.map(kind => format(values[kind]!)),
    ...competitorsOf(tools).map(kind => (
      deltaOf ? formatDelta(deltaOf(kawapress), deltaOf(values[kind]!)) : ''
    )),
  ]
}

function title(tools: readonly SiteKind[]): string {
  return `# ${tools.map(kind => SITE_LABELS[kind]).join(' vs ')} benchmark`
}

/**
 * Render the report as Markdown: environment, method, default capabilities,
 * then one comparison table per content size.
 */
export function formatReport(report: BenchReport): string {
  const { tools } = report.settings
  const competitors = competitorsOf(tools)
  const lines: string[] = [
    title(tools),
    '',
    `Generated at ${report.generatedAt} by \`pnpm bench\` on a single machine.`,
    'Every site is written from the same seeded fixture (`bench/src/fixture.ts`), so only the generator differs.',
    'A size is the number of guide pages; the home page is generated in addition to them.',
    'Every generator is installed from npm into a directory of its own and runs on the Node listed below; KawaPress from this checkout is packed with the release scripts first, so the published files are measured.',
    '',
    '## Machine',
    '',
    ...table(['Item', 'Value'], [
      ['CPU', report.environment.cpuModel],
      ['Cores', String(report.environment.cores)],
      ['RAM', `${report.environment.memoryGiB} GiB`],
      ['OS', report.environment.os],
      ['Node', report.environment.nodeVersion],
      ...tools.map((kind) => {
        const info = report.tools.generators[kind]!
        const sha = kind === 'kawapress' ? `, git ${report.tools.kawapressGitSha}` : ''
        return [SITE_LABELS[kind], `${info.version} (${info.source}${sha})`]
      }),
      ['Lighthouse', report.tools.lighthouseVersion ?? 'not run'],
    ]),
    '',
    '## How to read the numbers',
    '',
    '- **Cold build**: build output and Vite caches are deleted before every run. The median of all runs is reported together with every single run.',
    '- **Dev ready**: the dev server is started, then a headless Chromium opens `/` and the run ends once the home page heading is on screen. The page is retried until the server answers. A dev server that answers with an empty shell and renders in the browser, as VitePress does, is measured until the reader sees the page. Caches are deleted before every run.',
    '- **Dev first HTML response**: recorded on the same page load as `Dev ready`, at the moment the HTML document for `/` arrived. It is kept because older reports used it; on its own it flatters tools that send a shell and paint later, so compare `Dev ready`. Reports written before the browser measurement are not comparable with these numbers.',
    '- **First paint size**: the built home page and one guide page are measured. The HTML document itself plus every module script, module preload and stylesheet it references are counted, and relative imports of those chunks are followed because the browser downloads them too. The document is included because the generators inline data into it, VitePress its page manifest for example. `HTML + JS + CSS` is everything one first paint downloads; the rows below it break that down. Raw, gzip (level 9) and brotli (quality 11).',
    '- **Hydration done / Client navigation**: measured on the built site, served by each tool\'s own preview command, in a headless Chromium with a fresh context per run. `Hydration done` starts at the document navigation and ends when Vue marks the container as mounted (`__vue_app__`), a mark every tool sets inside `app.mount()`, so no build output is patched. `Client navigation` clicks the sidebar link of the next page and ends when that page\'s heading is on screen; the page itself watches for it per animation frame, and every run navigates three times and reports the median, because a single navigation of a local site is small enough to drown in scheduler noise.',
    '- **Per extra page**: how many bytes one more page adds, taken from the smallest and the largest size of this run: the difference of the guide page\'s HTML and JS, divided by the page difference.',
    '- **Lighthouse**: desktop preset, performance and accessibility of the home page, served by each tool\'s own preview command. Runs only with `--lighthouse`.',
    ...(competitors.length > 0
      ? [`- **Δ**: relative difference of KawaPress against ${competitors.map(kind => SITE_LABELS[kind]).join(' and ')}, of the median duration or of the gzip size for the size rows. Negative means KawaPress is smaller or faster.`]
      : []),
    '',
    '## What each tool enables by default',
    '',
    ...table(['Capability', ...tools.map(kind => SITE_LABELS[kind])], DEFAULT_CAPABILITIES.map(item => [
      item.capability,
      ...tools.map(kind => item[kind]),
    ])),
    '',
  ]

  for (const result of report.results) {
    const runs = report.settings.runs
    const medianRow = (label: string, values: PerTool<Measurement>) => comparisonRow(
      `${label}, median of ${runs} ${runs === 1 ? 'run' : 'runs'}`,
      tools,
      values,
      value => formatDuration(value.medianMs),
      value => value.medianMs,
    )
    const allRuns = (label: string, values: PerTool<Measurement>) => comparisonRow(
      label,
      tools,
      values,
      value => formatRuns(value.runsMs),
    )
    const asset = (
      label: string,
      page: keyof SizeAssets,
      pick: (size: PageSizeResult) => AssetSize,
      withDelta = false,
    ) => comparisonRow(
      label,
      tools,
      mapTools(tools, result.assets, assets => pick(assets[page])),
      formatAssetSize,
      // The delta compares gzip, the number a visitor actually downloads.
      withDelta ? size => size.gzip : undefined,
    )
    const dev = (metric: keyof DevMeasurement) => mapTools(tools, result.dev, value => value[metric])
    const browser = (metric: keyof PageLoads) => mapTools(tools, result.browser, value => value[metric])

    const rows: string[][] = [
      medianRow('Cold build', result.build),
      allRuns('Cold build, all runs', result.build),
      medianRow('Dev ready', dev('contentVisible')),
      allRuns('Dev ready, all runs', dev('contentVisible')),
      medianRow('Dev first HTML response', dev('firstHtml')),
      allRuns('Dev first HTML response, all runs', dev('firstHtml')),
      medianRow('Hydration done', browser('hydration')),
      allRuns('Hydration done, all runs', browser('hydration')),
      medianRow('Client navigation', browser('clientNavigation')),
      allRuns('Client navigation, all runs', browser('clientNavigation')),
      asset('Home page first paint, HTML + JS + CSS, raw / gzip / brotli', 'home', size => size.firstPaint, true),
      asset('Home page HTML, raw / gzip / brotli', 'home', size => size.html),
      asset('Home page JS, raw / gzip / brotli', 'home', size => size.js),
      asset('Home page CSS, raw / gzip / brotli', 'home', size => size.css),
      asset('Guide page first paint, HTML + JS + CSS, raw / gzip / brotli', 'guide', size => size.firstPaint, true),
      asset('Guide page HTML, raw / gzip / brotli', 'guide', size => size.html),
      asset('Guide page JS, raw / gzip / brotli', 'guide', size => size.js),
      asset('Guide page CSS, raw / gzip / brotli', 'guide', size => size.css),
    ]

    if (result.lighthouse) {
      rows.push(
        comparisonRow('Lighthouse performance', tools, result.lighthouse, score => String(score.performance), score => score.performance),
        comparisonRow('Lighthouse accessibility', tools, result.lighthouse, score => String(score.accessibility), score => score.accessibility),
      )
    }

    lines.push(
      `## ${result.size} guide pages (+1 home)`,
      '',
      ...table(comparisonHeader(tools), rows),
      '',
    )
  }

  const growth = perExtraPageSection(report.results, tools)
  if (growth.length > 0) {
    lines.push(
      '## Per extra page',
      '',
      'How many bytes one more page adds to a guide page load, measured between the smallest and the largest size above.',
      '',
      ...growth,
      '',
    )
  }

  return `${lines.join('\n').trimEnd()}\n`
}

function mapTools<T, U>(tools: readonly SiteKind[], values: PerTool<T>, map: (value: T) => U): PerTool<U> {
  return Object.fromEntries(tools.map(kind => [kind, map(values[kind]!)])) as PerTool<U>
}

function perExtraPageSection(results: readonly SizeResult[], tools: readonly SiteKind[]): string[] {
  const growth: PerTool<number> = {}
  for (const kind of tools) {
    const bytes = perExtraPage(results.map(result => ({
      size: result.size,
      bytes: guideHtmlAndJsGzip(result, kind),
    })))
    if (bytes === undefined) {
      return []
    }
    growth[kind] = bytes
  }

  const sizes = results.map(result => result.size).sort((left, right) => left - right)
  return table(comparisonHeader(tools), [
    comparisonRow(
      `Guide page HTML + JS, gzip, per extra page (${sizes[0]} → ${sizes[sizes.length - 1]} pages)`,
      tools,
      growth,
      formatByteCount,
      bytes => bytes,
    ),
  ])
}

export function formatReportJson(report: BenchReport): string {
  return `${JSON.stringify(report, null, 2)}\n`
}

/**
 * File name shared by the Markdown and JSON result, `<date>-<shortsha>`, with the
 * KawaPress release appended when the run measured one from npm.
 */
export function reportFileBaseName(report: BenchReport): string {
  const date = report.generatedAt.slice(0, 10)
  const sha = report.tools.kawapressGitSha.replace(/-dirty$/, '') || 'unknown'
  const kawapress = report.tools.generators.kawapress
  const release = kawapress?.source.startsWith('npm ') ? `-kawapress-${kawapress.version}` : ''
  return `${date}-${sha}${release}`
}
