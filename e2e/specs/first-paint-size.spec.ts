import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { expect, test } from '../support/fixtures'

const distDir = fileURLToPath(new URL('../../docs/dist/', import.meta.url))

/**
 * The home page JS budget from the performance spec. It catches a dependency
 * that slips into the app chunk, such as a Markdown parser pulled in through
 * the `kawapress` root entry, which grew this number by about 40 KB once.
 */
const HOME_JS_BUDGET = 85 * 1024

test('the home page first paint JS stays within budget', () => {
  const html = readFileSync(`${distDir}index.html`, 'utf8')
  const scripts = new Set(
    [...html.matchAll(/<(?:script|link)\s[^>]*?\s(?:src|href)="[^"]*?(assets\/[^"]+\.js)"/g)].map(match => match[1]!),
  )
  expect(scripts.size).toBeGreaterThan(0)

  const sizes = [...scripts].map(file => ({ file, gzip: gzipSync(readFileSync(`${distDir}${file}`), { level: 9 }).length }))
  const total = sizes.reduce((sum, { gzip }) => sum + gzip, 0)
  expect(total, sizes.map(({ file, gzip }) => `${file}: ${(gzip / 1024).toFixed(1)} KB`).join('\n')).toBeLessThan(HOME_JS_BUDGET)
})
