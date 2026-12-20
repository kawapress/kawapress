import { readFile } from 'node:fs/promises'
import { Window } from 'happy-dom'
import { KAWA_TOKEN_NAMES } from 'kawapress'
import { describe, expect, it } from 'vitest'

/**
 * `preflight.css` is the one stylesheet nagi contributes to `kawa.base`: a
 * normalization every plugin's own styles must be able to override.
 */
const PREFLIGHT = 'preflight.css'
const PREFLIGHT_LAYER = '@layer kawa.base {'
const THEME_LAYER = '@layer kawa.theme {'

describe('nagi theme styles', () => {
  it('keeps theme styles in the theme layer and preflight in the base layer', async () => {
    const files = await themeStylesheetNames()
    expect(files.length).toBeGreaterThan(1)

    for (const file of files) {
      const css = await readThemeStylesheet(file)
      const layer = file === PREFLIGHT ? PREFLIGHT_LAYER : THEME_LAYER

      expect(css, `${file} needs a ${layer} block`).toContain(layer)
      expect(css.trimEnd().endsWith('}'), `${file} closes its layer`).toBe(true)
    }
  })

  it('maps every shared token onto the nagi palette in one place', async () => {
    const vars = await readThemeStylesheet('vars.css')

    for (const token of KAWA_TOKEN_NAMES) {
      expect(vars, `vars.css maps ${token}`).toContain(`\n    ${token}: `)
    }
    // Plugin-specific variables belong to the plugins, not to the theme.
    expect(vars).not.toMatch(/--kawa-search-/)
    expect(vars).not.toMatch(/--twoslash-/)
    expect(vars).not.toMatch(/--kawa-container-accent:/)
  })

  it('imports third-party CSS into the theme layer', async () => {
    const theme = await readThemeStylesheet('../theme.css')

    expect(theme).toContain(
      '@import url(\'overlayscrollbars/styles/overlayscrollbars.css\') layer(kawa.theme);',
    )
  })

  it('styles Markdown prose (including [[toc]] and container bodies) while skipping .kawa-* plugin elements', async () => {
    const contentCss = await readThemeStylesheet('content.css')
    const ioriContentCss = await readFile(new URL('../../preset-iori/src/styles/content.css', import.meta.url), 'utf8')
    const componentDemoCss = await readFile(new URL('../../plugin-vue-component-demo/src/component-demo.css', import.meta.url), 'utf8')

    expect(componentDemoCss).not.toContain('!important')

    const selectors = extractElementSelectors(contentCss)
    const ioriSelectors = extractElementSelectors(ioriContentCss)

    const window = new Window()
    window.document.body.innerHTML = `
      <article class="nagi-doc iori-content">
        <nav class="kawa-toc">
          <ul id="toc-list">
            <li id="toc-item-1"><a id="toc-link" href="#intro">Intro</a><ul id="toc-nested"><li id="toc-nested-item"><a href="#sub">Sub</a></li></ul></li>
            <li id="toc-item-2"><a href="#next">Next</a></li>
          </ul>
        </nav>

        <div class="kawa-container kawa-container--info">
          <p class="kawa-container__title" id="container-title">Info</p>
          <p id="container-prose-p">Prose paragraph inside container</p>
          <ul id="container-prose-ul">
            <li id="container-prose-li-1">First</li>
            <li id="container-prose-li-2">Second</li>
          </ul>
        </div>

        <div class="kawa-alert kawa-alert--note">
          <p class="kawa-alert__title" id="alert-title">Note</p>
          <p id="alert-prose-p">Prose paragraph inside alert</p>
        </div>

        <details id="prose-details">
          <summary id="prose-summary">Fold me</summary>
          <p id="prose-details-p">Body</p>
        </details>

        <div class="kawa-file-tree">
          <ul class="kawa-file-tree__list" id="tree-root">
            <li class="kawa-file-tree__item kawa-file-tree__item--directory" id="tree-item-1">
              <details open>
                <summary class="kawa-file-tree__row" id="tree-summary">docs/</summary>
                <ul class="kawa-file-tree__list" id="tree-nested">
                  <li class="kawa-file-tree__item kawa-file-tree__item--file" id="tree-nested-1"><span class="kawa-file-tree__row">a.md</span></li>
                  <li class="kawa-file-tree__item kawa-file-tree__item--file" id="tree-nested-2"><span class="kawa-file-tree__row">b.md</span></li>
                </ul>
              </details>
            </li>
            <li class="kawa-file-tree__item kawa-file-tree__item--file" id="tree-item-2"><span class="kawa-file-tree__row">package.json</span></li>
          </ul>
        </div>

        <figure class="kawa-component-demo" id="demo-figure">
          <div class="kawa-component-demo__stage">
            <p class="kawa-component-demo__placeholder" id="demo-placeholder">Loading…</p>
          </div>
          <figcaption class="kawa-component-demo__caption" id="demo-caption">Caption</figcaption>
          <details class="kawa-playground__events" open>
            <summary class="kawa-playground__events-summary" id="demo-summary">Events</summary>
            <ol class="kawa-playground__log" id="demo-log">
              <li class="kawa-playground__log-line" id="demo-log-1">click</li>
              <li class="kawa-playground__log-line" id="demo-log-2">change</li>
            </ol>
          </details>
        </figure>

        <p><a class="kawa-openapi-ref" id="plugin-link" href="/openapi/orders">Orders</a></p>
      </article>
    `

    const matchesAny = (pool: string[], id: string): string[] => {
      const element = window.document.getElementById(id)!
      return pool.filter(selector => element.matches(selector))
    }

    // Plugin-owned `.kawa-*` list, item, summary, paragraph, figure, and link elements are untouched by theme prose rules.
    for (const id of [
      'tree-root',
      'tree-nested',
      'tree-item-1',
      'tree-item-2',
      'tree-nested-1',
      'tree-nested-2',
      'tree-summary',
      'demo-figure',
      'demo-placeholder',
      'demo-caption',
      'demo-summary',
      'demo-log',
      'demo-log-1',
      'demo-log-2',
      'plugin-link',
    ]) {
      // Exclude `.nagi-doc [id]` which only sets scroll-margin-top on anchored nodes.
      const nagiMatches = matchesAny(selectors, id).filter(selector => selector !== '.nagi-doc [id]')
      expect(nagiMatches, `nagi prose rules must not match #${id}`).toEqual([])

      const ioriMatches = matchesAny(ioriSelectors, id).filter(selector => selector !== '.iori-content > :where(*)')
      expect(ioriMatches, `iori prose rules must not match #${id}`).toEqual([])
    }

    // `<nav class="kawa-toc">` outputs bare `<ul><li><a>` and relies on theme prose list/link styling.
    expect(matchesAny(selectors, 'toc-list')).toContain('.nagi-doc ul:where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'toc-nested')).toContain('.nagi-doc li:where(:not([class*="kawa-"])) > :where(ol, ul):where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'toc-item-2')).toContain('.nagi-doc :where(ul, ol):where(:not([class*="kawa-"])) > li:where(:not([class*="kawa-"])) + li:where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'toc-link')).toContain('.nagi-doc a:not(.header-anchor, [class*="kawa-"], .kawa-api-signature a)')
    expect(matchesAny(ioriSelectors, 'toc-list')).toContain('.iori-content :where(ul, ol):where(:not([class*="kawa-"]))')
    expect(matchesAny(ioriSelectors, 'toc-item-2')).toContain('.iori-content :where(ul, ol):where(:not([class*="kawa-"])) > :where(li:not([class*="kawa-"])) + :where(li:not([class*="kawa-"]))')
    expect(matchesAny(ioriSelectors, 'toc-link')).toContain('.iori-content :where(a:not(.header-anchor, [class*="kawa-"], .kawa-api-signature a))')

    // Authored Markdown inside `.kawa-container` / `.kawa-alert` and bare `<details><summary>` keep prose styling.
    expect(matchesAny(selectors, 'container-prose-p')).toContain('.nagi-doc p:where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'container-prose-ul')).toContain('.nagi-doc ul:where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'container-prose-li-2')).toContain('.nagi-doc :where(ul, ol):where(:not([class*="kawa-"])) > li:where(:not([class*="kawa-"])) + li:where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'alert-prose-p')).toContain('.nagi-doc p:where(:not([class*="kawa-"]))')
    expect(matchesAny(selectors, 'prose-summary')).toContain('.nagi-doc :where(p, img, summary):where(:not([class*="kawa-"]))')
  })
})

/**
 * Pulls real element selectors (dropping pseudo-elements like `::after` / `::marker`
 * and `:hover` / `:focus-visible` state selectors) out of a theme stylesheet so
 * `Element.matches()` can verify which DOM nodes the stylesheet targets.
 */
function extractElementSelectors(css: string): string[] {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const selectors: string[] = []
  for (const match of withoutComments.matchAll(/([^{}]+)\{/g)) {
    const raw = match[1]!.trim()
    if (!raw || raw.startsWith('@')) {
      continue
    }
    for (const part of splitSelectorList(raw)) {
      if (part.includes('::') || part.includes(':hover') || part.includes(':focus')) {
        continue
      }
      selectors.push(part)
    }
  }
  return selectors
}

function splitSelectorList(raw: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch === '(' || ch === '[') {
      depth++
    }
    else if (ch === ')' || ch === ']') {
      depth--
    }
    else if (ch === ',' && depth === 0) {
      const part = raw.slice(start, i).trim().replace(/\s+/g, ' ')
      if (part) {
        parts.push(part)
      }
      start = i + 1
    }
  }
  const tail = raw.slice(start).trim().replace(/\s+/g, ' ')
  if (tail) {
    parts.push(tail)
  }
  return parts
}

/** The stylesheets `theme.css` pulls in, so this test follows the real entry. */
async function themeStylesheetNames(): Promise<string[]> {
  const theme = await readThemeStylesheet('../theme.css')
  return [...theme.matchAll(/@import '\.\/styles\/([\w-]+\.css)'/g)]
    .map(match => match[1])
}

function readThemeStylesheet(file: string): Promise<string> {
  return readFile(new URL(`styles/${file}`, import.meta.url), 'utf8')
}
