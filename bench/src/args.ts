import type { KawapressSource } from './install.ts'
import type { SiteKind } from './sites.ts'
import { SITE_KINDS } from './sites.ts'

const DEFAULT_SIZES = [50, 500, 2000]
const DEFAULT_RUNS = 3
const MIN_SIZE = 3
const MAX_SIZE = 10_000

export interface RunOptions {
  /** Guide page counts to measure. */
  sizes: number[]
  /** Runs per measurement. */
  runs: number
  /** Whether to run Lighthouse as well. */
  lighthouse: boolean
  /** Generators to compare, in report order. */
  tools: SiteKind[]
  /** Which KawaPress to measure: packed from this checkout, or a release from npm. */
  kawapress: KawapressSource
}

export const USAGE = `Usage: pnpm bench [--sizes 50,500,2000] [--runs 3] [--tools ${SITE_KINDS.join(',')}] [--kawapress local] [--lighthouse]

  --sizes       Comma separated guide page counts to measure (default: ${DEFAULT_SIZES.join(',')})
  --runs        Runs per measurement, the median is reported (default: ${DEFAULT_RUNS})
  --tools       Comma separated generators to compare (default: ${SITE_KINDS.join(',')}); kawapress is always included
  --kawapress   \`local\` packs this checkout with the release scripts; a version such as 0.10.0 installs that release from npm (default: local)
  --lighthouse  Also score the home page with Lighthouse (needs Chrome)`

/** Parse the benchmark CLI arguments; every invalid value explains how to fix it. */
export function parseArgs(argv: readonly string[]): RunOptions {
  const options: RunOptions = {
    sizes: [...DEFAULT_SIZES],
    runs: DEFAULT_RUNS,
    lighthouse: false,
    tools: [...SITE_KINDS],
    kawapress: { kind: 'local' },
  }

  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index]!
    if (argument === '--lighthouse') {
      options.lighthouse = true
      continue
    }
    if (!argument.startsWith('--')) {
      throw new Error(`Benchmark: unexpected argument \`${argument}\`.\n\n${USAGE}`)
    }

    const [name, inlineValue] = splitOption(argument)
    if (!['--sizes', '--runs', '--tools', '--kawapress'].includes(name)) {
      throw new Error(`Benchmark: unknown option \`${name}\`.\n\n${USAGE}`)
    }

    const value = inlineValue ?? argv[++index]
    if (value === undefined) {
      throw new Error(`Benchmark: \`${name}\` needs a value.\n\n${USAGE}`)
    }
    if (name === '--sizes') {
      options.sizes = parseSizes(value)
    }
    else if (name === '--runs') {
      options.runs = parseRuns(value)
    }
    else if (name === '--tools') {
      options.tools = parseTools(value)
    }
    else {
      options.kawapress = parseKawapressSource(value)
    }
  }

  return options
}

function splitOption(argument: string): [string, string | undefined] {
  const separator = argument.indexOf('=')
  return separator === -1
    ? [argument, undefined]
    : [argument.slice(0, separator), argument.slice(separator + 1)]
}

function parseSizes(value: string): number[] {
  const sizes = value.split(',').map((part) => {
    const size = Number(part.trim())
    if (!Number.isInteger(size) || size < MIN_SIZE || size > MAX_SIZE) {
      throw new Error(
        `Benchmark: \`--sizes\` expects comma separated integers between ${MIN_SIZE} and ${MAX_SIZE}, got \`${value}\`.`,
      )
    }
    return size
  })
  return [...new Set(sizes)].sort((left, right) => left - right)
}

function parseRuns(value: string): number {
  const runs = Number(value.trim())
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error(`Benchmark: \`--runs\` expects a positive integer, got \`${value}\`.`)
  }
  return runs
}

function parseTools(value: string): SiteKind[] {
  const requested = new Set(value.split(',').map(part => part.trim()).filter(Boolean))
  for (const tool of requested) {
    if (!SITE_KINDS.includes(tool as SiteKind)) {
      throw new Error(`Benchmark: \`--tools\` expects a comma separated list of ${SITE_KINDS.join(', ')}, got \`${tool}\`.`)
    }
  }
  // KawaPress is what every other tool is compared against, so it always runs.
  return SITE_KINDS.filter(kind => kind === 'kawapress' || requested.has(kind))
}

function parseKawapressSource(value: string): KawapressSource {
  const trimmed = value.trim()
  if (trimmed === 'local') {
    return { kind: 'local' }
  }
  if (!/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(trimmed)) {
    throw new Error(`Benchmark: \`--kawapress\` expects \`local\` or a released version such as 0.10.0, got \`${value}\`.`)
  }
  return { kind: 'npm', version: trimmed }
}
