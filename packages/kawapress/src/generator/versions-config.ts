import type { KawapressConfig } from '../api/config'
import type { LocaleConfig } from '../core/site'
import type { ResolvedVersion, ResolvedVersionsConfig } from '../core/version'
import { isPlainObject } from '../core/head'

const VERSION_PATH_RE = /^[\w.-]+$/

/**
 * `versions` of the site config, checked and normalized: every earlier version
 * becomes `{ path, label, link? }`. A version path is one URL segment that no
 * locale key and no other version uses.
 */
export function resolveVersionsConfig(
  versions: KawapressConfig['versions'],
  locales: Readonly<Record<string, LocaleConfig>>,
): ResolvedVersionsConfig | undefined {
  if (versions === undefined) {
    return undefined
  }
  if (!isPlainObject(versions)) {
    throw new TypeError(
      `KawaPress: versions must be an object, got ${describe(versions)} in kawapress.config.ts.`,
    )
  }
  const { latest, previous } = versions as Record<string, unknown>
  if (typeof latest !== 'string' || !latest.trim()) {
    throw new TypeError(
      `KawaPress: versions.latest must be a non-empty string, got ${JSON.stringify(latest)} in kawapress.config.ts.`,
    )
  }
  if (!Array.isArray(previous)) {
    throw new TypeError(
      `KawaPress: versions.previous must be an array, got ${describe(previous)} in kawapress.config.ts.`,
    )
  }

  const seen = new Set<string>()
  const resolved = previous.map((entry, index) => {
    const version = resolveVersion(entry, `versions.previous[${index}]`)
    if (Object.hasOwn(locales, version.path)) {
      throw new Error(
        `KawaPress: versions.previous[${index}].path ${JSON.stringify(version.path)} is also a locale key; `
        + `use another folder name in kawapress.config.ts.`,
      )
    }
    if (seen.has(version.path)) {
      throw new Error(
        `KawaPress: versions.previous[${index}].path ${JSON.stringify(version.path)} is listed twice in kawapress.config.ts.`,
      )
    }
    seen.add(version.path)
    return version
  })

  return Object.freeze({ latest, previous: Object.freeze(resolved) })
}

function resolveVersion(entry: unknown, configPath: string): ResolvedVersion {
  if (typeof entry === 'string') {
    return Object.freeze({ path: checkPath(entry, configPath), label: entry })
  }
  if (!isPlainObject(entry)) {
    throw new TypeError(
      `KawaPress: ${configPath} must be a string or an object, got ${describe(entry)} in kawapress.config.ts.`,
    )
  }
  const { path, label, link } = entry as Record<string, unknown>
  const versionPath = checkPath(path, `${configPath}.path`)
  if (label !== undefined && (typeof label !== 'string' || !label.trim())) {
    throw new TypeError(
      `KawaPress: ${configPath}.label must be a non-empty string, got ${JSON.stringify(label)} in kawapress.config.ts.`,
    )
  }
  if (link !== undefined && !isAbsoluteUrl(link)) {
    throw new TypeError(
      `KawaPress: ${configPath}.link must be an absolute URL such as https://v1.example.com/, `
      + `got ${JSON.stringify(link)} in kawapress.config.ts.`,
    )
  }
  return Object.freeze({
    path: versionPath,
    label: (label as string | undefined) ?? versionPath,
    ...(link === undefined ? {} : { link: link as string }),
  })
}

function checkPath(value: unknown, configPath: string): string {
  if (typeof value !== 'string' || !VERSION_PATH_RE.test(value) || value === '.' || value === '..') {
    throw new Error(
      `KawaPress: ${configPath} must be one URL segment of letters, digits, ".", "_" or "-", `
      + `got ${JSON.stringify(value)} in kawapress.config.ts.`,
    )
  }
  return value
}

function isAbsoluteUrl(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false
  }
  try {
    return /^https?:$/.test(new URL(value).protocol)
  }
  catch {
    return false
  }
}

function describe(value: unknown): string {
  if (value === null) {
    return 'null'
  }
  return Array.isArray(value) ? 'an array' : typeof value
}
