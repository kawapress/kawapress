// @vitest-environment happy-dom

import type { App, ShallowRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick, shallowRef } from 'vue'
import NavigationProgress from './NavigationProgress.vue'

const testState = vi.hoisted(() => ({
  pendingRoute: undefined as unknown as ShallowRef<{ path: string } | null>,
}))

vi.mock('kawapress/client', () => ({
  useRouter: () => ({ pendingRoute: testState.pendingRoute }),
}))

let app: App
let root: HTMLElement

function bar(): Element | null {
  return root.querySelector('.nagi-progress:not(.nagi-progress-leave-active)')
}

async function load(path: string | null): Promise<void> {
  testState.pendingRoute.value = path === null ? null : { path }
  await nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
  testState.pendingRoute = shallowRef(null)
  root = document.createElement('div')
  document.body.append(root)
  app = createApp(NavigationProgress)
  app.mount(root)
})

afterEach(() => {
  app.unmount()
  root.remove()
  vi.useRealTimers()
})

describe('navigationProgress', () => {
  it('renders nothing while no page is loading', () => {
    expect(bar()).toBeNull()
  })

  it('stays out of the way of a page that arrives at once', async () => {
    await load('/guide/intro')
    await vi.advanceTimersByTimeAsync(100)
    expect(bar()).toBeNull()

    await load(null)
    await vi.advanceTimersByTimeAsync(1000)
    expect(bar()).toBeNull()
  })

  it('shows up when the page keeps the reader waiting and leaves with it', async () => {
    await load('/guide/intro')
    await vi.advanceTimersByTimeAsync(150)
    expect(bar()).not.toBeNull()
    expect(bar()?.getAttribute('aria-hidden')).toBe('true')

    await load(null)
    expect(bar()).toBeNull()
  })

  it('stays on screen when the reader clicks another link while waiting', async () => {
    await load('/guide/intro')
    await vi.advanceTimersByTimeAsync(150)

    await load('/guide/routing')

    expect(bar()).not.toBeNull()
  })
})
