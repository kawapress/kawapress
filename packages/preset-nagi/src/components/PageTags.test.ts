// @vitest-environment happy-dom

import type { App, ShallowRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, shallowRef } from 'vue'
import PageTags from './PageTags.vue'

const testState = vi.hoisted(() => ({
  page: undefined as unknown as ShallowRef<{ frontmatter: Record<string, unknown> } | undefined>,
  locale: undefined as unknown as ShallowRef<{ lang?: string }>,
  themeConfig: undefined as unknown as ShallowRef<Record<string, unknown>>,
}))

vi.mock('kawapress/client', () => ({
  usePageData: () => testState.page,
  useLocale: () => ({ locale: testState.locale }),
  useThemeConfig: () => testState.themeConfig,
}))

let app: App<Element> | undefined

beforeEach(() => {
  testState.page = shallowRef({ frontmatter: {} })
  testState.locale = shallowRef({ lang: 'zh-CN' })
  testState.themeConfig = shallowRef({})
  document.body.innerHTML = '<div id="app"></div>'
})

afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
})

function mount(): void {
  app = createApp(PageTags)
  app.mount('#app')
}

describe('page tags under the title', () => {
  it('renders no element for a page without tags', () => {
    mount()
    expect(document.querySelector('#app')!.children).toHaveLength(0)
  })

  it('renders one chip per tag, in the language of the locale', async () => {
    testState.page.value = { frontmatter: { tags: ['new', 'deprecated', 'v2'] } }
    testState.themeConfig.value = { tags: { v2: { text: '2.0 起', type: 'tip' } } }
    mount()

    const chips = [...document.querySelectorAll('.nagi-page-tags > .nagi-tag')]
    expect(chips.map(chip => [chip.textContent, chip.className])).toEqual([
      ['新', 'nagi-tag nagi-tag--tip'],
      ['已废弃', 'nagi-tag nagi-tag--danger'],
      ['2.0 起', 'nagi-tag nagi-tag--tip'],
    ])

    testState.locale.value = { lang: 'en-US' }
    await nextTick()
    expect(document.querySelector('.nagi-tag')!.textContent).toBe('New')

    testState.page.value = { frontmatter: {} }
    await nextTick()
    expect(document.querySelector('.nagi-page-tags')).toBeNull()
  })
})
