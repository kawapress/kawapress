// @vitest-environment happy-dom

import type { Route } from '../core/router'
import { describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, shallowRef } from 'vue'
import { routerKey } from './router/injection'
import { useVersion } from './use-version'

vi.mock('virtual:kawapress-site', () => ({
  site: {
    title: 'Docs',
    base: '/docs/',
    head: [],
    webmcp: false,
    locales: { root: { label: '简体中文' }, en: { label: 'English' } },
    versions: {
      latest: 'v2',
      previous: [{ path: 'v1', label: 'v1.x' }, { path: 'v0', label: 'v0', link: 'https://v0.example.com/' }],
    },
  },
}))

const pages = new Set(['/', '/guide/start', '/en/guide/start', '/v1', '/v1/guide/start', '/en/v1'])

function versionAt(path: string) {
  const currentRoute = shallowRef({ path, fullPath: path } as Route)
  let context!: ReturnType<typeof useVersion>
  const app = createApp(defineComponent({
    setup() {
      context = useVersion()
      return () => h('div')
    },
  }))
  app.provide(routerKey, { currentRoute, hasPage: (route: string) => pages.has(route) } as never)
  app.mount(document.createElement('div'))
  return { context, currentRoute, app }
}

describe('useVersion', () => {
  it('reports the current version and the same page in every version', () => {
    const { context, currentRoute, app } = versionAt('/v1/guide/start')
    expect(context.enabled.value).toBe(true)
    expect(context.version.value).toEqual({ path: 'v1', label: 'v1.x', link: '/docs/v1/guide/start', latest: false, external: false })
    expect(context.versions.value.map(version => version.link))
      .toEqual(['/docs/guide/start', '/docs/v1/guide/start', 'https://v0.example.com/'])

    expect(context.withVersion('/guide/other#a')).toBe('/v1/guide/other#a')
    expect(context.withoutVersion('/v1/guide/start')).toBe('/guide/start')

    currentRoute.value = { path: '/en/guide/start', fullPath: '/en/guide/start' } as Route
    expect(context.version.value?.latest).toBe(true)
    expect(context.versions.value[1].link).toBe('/docs/en/v1')
    expect(context.withVersion('/en/guide/other')).toBe('/en/guide/other')
    app.unmount()
  })
})
