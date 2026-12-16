import { Buffer } from 'node:buffer'
import { execFile } from 'node:child_process'
import { access, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { pageChunkFileName } from '../core/page-chunk'

const run = promisify(execFile)

const kawapressPackageDirectory = fileURLToPath(new URL('../..', import.meta.url))
const kawapressBin = join(kawapressPackageDirectory, 'bin/kawapress.mjs')

/** Vite inlines `process.env.NODE_ENV`, so these dev-only markers reveal its value. */
const DEVELOPMENT_ONLY_MARKERS = [
  // Vue's dev-only devtools hook.
  '__VUE_DEVTOOLS_KIT',
  // Vue's dev-only warning header; production builds carry no warning code.
  '[Vue warn]',
]

/**
 * Start of the warning Vue prints for a text mismatch. It is only in the bundle
 * when `__VUE_PROD_HYDRATION_MISMATCH_DETAILS__` is on.
 */
const HYDRATION_DETAILS_MARKER = 'Hydration text mismatch'

/** A sentence only one page contains, so a chunk can be recognised by it. */
const PAGE_MARKER = 'Only this page mentions the yellow submarine.'

/**
 * Comment inside the template of a component. Vue's development compiler keeps
 * template comments, its production compiler strips them, so finding one in the
 * output proves the development compiler was loaded.
 */
const TEMPLATE_COMMENT_MARKER = 'probe-template-comment'

const PROBE_COMPONENT = `<template>
  <!-- ${TEMPLATE_COMMENT_MARKER} -->
  <p class="probe">probe</p>
</template>
`

const CONFIG = `export default {
  title: 'Build Env Test',
}
`

const HOME_PAGE = `---
title: Home
---

# Build Env Test
`

/** A guide page whose title the chunk test edits between two builds. */
function guidePage(title: string): string {
  return `---
title: ${title}
---

<script setup>
import Probe from '../Probe.vue'
</script>

# ${title}

${PAGE_MARKER}

<Probe />
`
}

/** A guide page that brings its own stylesheet. */
const STYLED_PAGE = `---
title: Styled
---

# Styled

<div class="styled-probe">styled</div>

<style>
.styled-probe { color: rgb(1, 2, 3); }
</style>
`

let siteDirectory: string

beforeEach(async () => {
  siteDirectory = await mkdtemp(join(tmpdir(), 'kawapress-build-'))
})

afterEach(async () => {
  await rm(siteDirectory, { force: true, recursive: true })
})

/**
 * Writes the smallest site that still loads a config file through Vite's
 * `runnerImport()`, which is the step that used to leave `NODE_ENV` at
 * "development" for the client build. `node_modules/kawapress` is a symlink
 * because the site is not installed, just like a `link:` dependency.
 */
async function createSite(config = CONFIG, moduleType: 'module' | 'commonjs' = 'module'): Promise<void> {
  await writeFile(join(siteDirectory, 'package.json'), JSON.stringify({
    name: 'build-env-test',
    private: true,
    type: moduleType,
  }, null, 2))
  await writeFile(join(siteDirectory, 'kawapress.config.ts'), config)
  await writeFile(join(siteDirectory, 'index.md'), HOME_PAGE)
  await mkdir(join(siteDirectory, 'guide'), { recursive: true })
  await writeFile(join(siteDirectory, 'Probe.vue'), PROBE_COMPONENT)
  await writeFile(join(siteDirectory, 'guide/one.md'), guidePage('One'))
  await writeFile(join(siteDirectory, 'guide/styled.md'), STYLED_PAGE)
  await mkdir(join(siteDirectory, 'node_modules'), { recursive: true })
  await symlink(
    kawapressPackageDirectory,
    join(siteDirectory, 'node_modules/kawapress'),
    'dir',
  )
}

async function buildWithoutNodeEnv(args: string[] = []): Promise<void> {
  const env: NodeJS.ProcessEnv = { ...process.env }
  delete env.NODE_ENV
  // The repository E2E switch turns the same flag on; keep it out of these builds.
  delete env.KAWAPRESS_E2E
  await run(process.execPath, [kawapressBin, 'build', ...args], {
    cwd: siteDirectory,
    env,
  })
}

/** Runs a build that is expected to fail and returns everything it printed. */
async function buildExpectingFailure(): Promise<string> {
  const env: NodeJS.ProcessEnv = { ...process.env }
  delete env.NODE_ENV
  try {
    await run(process.execPath, [kawapressBin, 'build'], { cwd: siteDirectory, env })
  }
  catch (error) {
    const failed = error as { stdout?: string, stderr?: string }
    return `${failed.stdout ?? ''}${failed.stderr ?? ''}`
  }
  throw new Error('KawaPress: the build was expected to fail but succeeded.')
}

/** Every client file below `dist`, relative to it, for example `assets/app-x.js`. */
async function listClientFiles(): Promise<string[]> {
  const entries = await readdir(join(siteDirectory, 'dist/assets'), {
    recursive: true,
    withFileTypes: true,
  })
  const assetsDirectory = join(siteDirectory, 'dist/assets')
  return entries
    .filter(entry => entry.isFile())
    .map(entry => `assets/${relative(assetsDirectory, join(entry.parentPath, entry.name)).replaceAll('\\', '/')}`)
    .sort()
}

async function readClientFile(file: string): Promise<string> {
  return readFile(join(siteDirectory, 'dist', file), 'utf8')
}

/** The one client file whose path starts with `prefix`, for example `assets/app-`. */
async function findClientFile(prefix: string): Promise<string> {
  const file = (await listClientFiles()).find(candidate => candidate.startsWith(prefix))
  expect(file, `client file ${prefix}* in dist`).toBeDefined()
  return file!
}

async function readPageTable(): Promise<Record<string, string | [string, string[], string[]]>> {
  const table = await findClientFile('assets/pages-')
  const source = await readClientFile(table)
  const json = source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)
  return JSON.parse(json) as Record<string, string | [string, string[], string[]]>
}

/** Content hash of a table entry, narrowed out of its tuple form. */
function hashOf(entry: string | [string, string[], string[]]): string {
  return typeof entry === 'string' ? entry : entry[0]
}

/** Page chunk file of a route, rebuilt from the hash the table stores. */
async function pageChunkOf(route: string): Promise<string> {
  const table = await readPageTable()
  return pageChunkFileName(route, hashOf(table[route]!))
}

describe('buildSite', () => {
  it('builds a site whose package.json is a CommonJS package', async () => {
    // Without `"type": "module"` Vite gives the server entry an `.mjs` name,
    // which prerendering has to find all the same.
    await createSite(CONFIG, 'commonjs')

    await buildWithoutNodeEnv()

    await expect(readFile(join(siteDirectory, 'dist/index.html'), 'utf8'))
      .resolves
      .toContain('Build Env Test')
  }, 300_000)

  it('ships the production build even when NODE_ENV is unset', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    const chunks = await Promise.all((await listClientFiles()).map(readClientFile))

    for (const marker of DEVELOPMENT_ONLY_MARKERS) {
      for (const [index, chunk] of chunks.entries()) {
        expect(chunk, `${marker} must be tree-shaken out of client chunk ${index}`)
          .not
          .toContain(marker)
      }
    }
  }, 300_000)

  it('keeps no template comment when NODE_ENV is unset', async () => {
    // Vue keeps template comments only in its development compiler, and it picks
    // the compiler when `@vue/compiler-core` is first required. The build has to
    // pin NODE_ENV before anything loads that module, or the development
    // compiler renders a comment node into every chunk and document.
    await createSite()
    await buildWithoutNodeEnv()

    for (const file of (await listClientFiles()).filter(name => name.endsWith('.js'))) {
      expect(await readClientFile(file), `${file} must come from the production compiler`)
        .not
        .toContain(TEMPLATE_COMMENT_MARKER)
    }

    for (const htmlFile of ['index.html', 'guide/one.html', 'guide/styled.html', '404.html']) {
      const html = await readFile(join(siteDirectory, 'dist', htmlFile), 'utf8')
      expect(html, `${htmlFile} must come from the production compiler`)
        .not
        .toContain(TEMPLATE_COMMENT_MARKER)
    }

    // The component itself is still rendered, only its comment node is gone.
    expect(await readClientFile(await pageChunkOf('/guide/one')))
      .toContain('class:`probe`')
  }, 300_000)

  it('leaves hydration mismatch details out by default', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    const app = await readClientFile(await findClientFile('assets/app-'))
    expect(app).toContain('Hydration completed but contains mismatches.')
    expect(app).not.toContain(HYDRATION_DETAILS_MARKER)
  }, 300_000)

  it('keeps hydration mismatch details with --debug-hydration', async () => {
    await createSite()
    await buildWithoutNodeEnv(['--debug-hydration'])

    const app = await readClientFile(await findClientFile('assets/app-'))
    expect(app).toContain(HYDRATION_DETAILS_MARKER)
    // Still a production build otherwise.
    expect(app).not.toContain('__VUE_DEVTOOLS_KIT')
  }, 300_000)

  it('keeps page code out of the app chunk', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    const app = await readClientFile(await findClientFile('assets/app-'))
    const page = await readClientFile(await pageChunkOf('/guide/one'))

    expect(page, 'the page chunk has to carry the page').toContain(PAGE_MARKER)
    expect(app, 'the app chunk must not carry any page').not.toContain(PAGE_MARKER)
  }, 300_000)

  it('records the content hash of every page instead of its file name', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    const table = await readPageTable()

    expect(Object.keys(table).sort()).toEqual(['/', '/guide/one', '/guide/styled'])
    // The route names the rest of the file, so the table stores the hash alone.
    for (const route of Object.keys(table)) {
      expect(hashOf(table[route]!), route).toMatch(/^[\w-]+$/)
      expect(await listClientFiles()).toContain(
        pageChunkFileName(route, hashOf(table[route]!)),
      )
    }

    // A page that needs nothing beyond its own chunk and the app chunk is a
    // plain string: the Vue SFC helper lives in the app chunk, so no page names
    // a second file of its own.
    expect(table['/guide/one']).toBeTypeOf('string')

    const styled = table['/guide/styled']
    expect(Array.isArray(styled), 'a styled page records its CSS').toBe(true)
    const [, extraJs, css] = styled as [string, string[], string[]]
    expect(css).toHaveLength(1)
    expect(css[0]).toMatch(/^assets\/(?:[^-\n\r\u2028\u2029]*-[^-\w\n\r\u2028\u2029])*[^-\n\r\u2028\u2029]*-[-\w]+(?:[^-\w\n\r\u2028\u2029](?:[^-\n\r\u2028\u2029]*-[^-\w\n\r\u2028\u2029])*[^-\n\r\u2028\u2029]*-[-\w]+)*\.css$/)
    expect(extraJs.every(file => file.endsWith('.js'))).toBe(true)
    // The stylesheet the table names is really part of the build output.
    expect(await listClientFiles()).toContain(css[0])
  }, 300_000)

  it('ships no Vue export helper chunk of its own', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    expect(
      (await listClientFiles()).filter(file => file.includes('_plugin-vue_export-helper')),
      'the helper every page imports belongs to the app chunk',
    ).toEqual([])
  }, 300_000)

  it('refuses a page chunk name the page table cannot derive', async () => {
    // A plugin that renames output files would make the browser build page file
    // names the prerendered table does not know, so the build has to stop and
    // say which option is at fault.
    await createSite(`import { definePlugin } from 'kawapress'

export default {
  title: 'Build Env Test',
  plugins: [
    definePlugin({
      name: 'test-rename-entries',
      setup(api) {
        api.vite((config) => {
          const output = config.environments.client.build.rolldownOptions.output
          output.entryFileNames = 'assets/[name].[hash].js'
        })
      },
    }),
  ],
}
`)

    const output = await buildExpectingFailure()

    expect(output).toContain('entryFileNames')
    expect(output).toContain('the page table derives page chunk file names')
  }, 300_000)

  it('ships no preload dependency table', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    for (const file of (await listClientFiles()).filter(name => name.endsWith('.js'))) {
      expect(await readClientFile(file), `${file} must not list preload dependencies`)
        .not
        .toContain('__vite__mapDeps')
    }
  }, 300_000)

  it('writes the WebMCP page list to a file only the page table names', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    const list = await findClientFile('assets/webmcp-pages-')
    expect(await readClientFile(list)).toContain('"path":"/guide/one"')
    expect(await readClientFile(await findClientFile('assets/pages-')))
      .toContain(`export const webMcpPageList = "/${list}"`)
    for (const file of (await listClientFiles()).filter(name => name.endsWith('.js') && !name.startsWith('assets/pages-'))) {
      expect(await readClientFile(file), `${file} must not name the page list`).not.toContain(list)
    }
  }, 300_000)

  it('keeps the app and the entry cached when only a page changes', async () => {
    await createSite()
    await buildWithoutNodeEnv()
    const before = {
      app: await findClientFile('assets/app-'),
      entry: await findClientFile('assets/entry-client-'),
      table: await findClientFile('assets/pages-'),
      page: await pageChunkOf('/guide/one'),
    }

    await writeFile(join(siteDirectory, 'guide/one.md'), guidePage('One Renamed'))
    await buildWithoutNodeEnv()
    const after = {
      app: await findClientFile('assets/app-'),
      entry: await findClientFile('assets/entry-client-'),
      table: await findClientFile('assets/pages-'),
      page: await pageChunkOf('/guide/one'),
    }

    // The page chunk carries the new title and the table names that new chunk,
    // so both change. The app chunk holds framework and theme code and the entry
    // only names the app chunk, so neither may move.
    expect(after.page).not.toBe(before.page)
    expect(after.table).not.toBe(before.table)
    expect(after.app).toBe(before.app)
    expect(after.entry).toBe(before.entry)
  }, 300_000)

  it('points every prerendered page at the page table', async () => {
    await createSite()
    await buildWithoutNodeEnv()

    const table = (await findClientFile('assets/pages-')).replace('assets/', '')
    for (const htmlFile of ['index.html', 'guide/one.html', 'guide/styled.html', '404.html']) {
      const html = await readFile(join(siteDirectory, 'dist', htmlFile), 'utf8')
      expect(html, `${htmlFile} must preload ${table}`).toContain(
        `<link rel="modulepreload" href="/assets/${table}">`,
      )
      expect(html, `${htmlFile} must tell the client where the table is`).toContain(
        `<meta name="kawapress-pages" content="/assets/${table}">`,
      )
    }
  }, 300_000)

  it('prerenders the pages a plugin adds, with a chunk of their own', async () => {
    await createSite(`import { definePlugin } from 'kawapress'

const pages = definePlugin({
  name: 'local-pages',
  setup(api) {
    api.pages('/api/[name]', ({ command }) => [
      { name: 'core', markdown: '# Core API\\n\\nBuilt by the ' + command + ' command.\\n' },
    ])
    api.pages('/zh/api/', () => ({ markdown: '# 接口\\n', frontmatter: { title: '接口' } }))
  },
})

export default {
  title: 'Plugin Pages Test',
  plugins: [pages],
}
`)
    await buildWithoutNodeEnv()

    const core = await readFile(join(siteDirectory, 'dist/api/core.html'), 'utf8')
    expect(core).toContain('<title>Core API | Plugin Pages Test</title>')
    const zh = await readFile(join(siteDirectory, 'dist/zh/api.html'), 'utf8')
    expect(zh).toContain('<title>接口 | Plugin Pages Test</title>')
    const table = await readPageTable()
    expect(Object.keys(table).sort()).toEqual([
      '/',
      '/api/core',
      '/guide/one',
      '/guide/styled',
      '/zh/api',
    ])
    expect(await readClientFile(await pageChunkOf('/api/core'))).toContain('Built by the build command.')
  }, 300_000)

  it('resolves the relative images of a page made from a file against the file', async () => {
    await createSite(`export default {
  title: 'Plugin Pages Test',
  srcExclude: ['notes/**'],
  plugins: [{
    name: 'local-notes',
    setup(api) {
      api.pages('/docs/[...slug]', './notes/[...slug].md')
    },
  }],
}
`)
    await mkdir(join(siteDirectory, 'notes/deep'), { recursive: true })
    await writeFile(join(siteDirectory, 'notes/deep/page.md'), '# Deep\n\n![logo](./logo.png)\n\n<img src="../top.png" alt="top">\n')
    await writeFile(join(siteDirectory, 'notes/deep/logo.png'), Buffer.alloc(6000, 1))
    await writeFile(join(siteDirectory, 'notes/top.png'), Buffer.alloc(6000, 2))
    await buildWithoutNodeEnv()

    const chunk = await readClientFile(await pageChunkOf('/docs/deep/page'))
    const images = [...chunk.matchAll(/assets\/((?:logo|top)-[\w-]+\.png)/g)].map(match => match[1]!)
    expect(images.map(image => image.split('-')[0]).sort()).toEqual(['logo', 'top'])
    for (const image of images) {
      await expect(access(join(siteDirectory, 'dist/assets', image))).resolves.toBeUndefined()
    }
  }, 300_000)
})
