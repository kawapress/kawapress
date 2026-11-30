import type { VNode } from 'vue'
import { defineComponent, Fragment, h, shallowRef, useId } from 'vue'
import { USAGE_COMPONENT_NAME } from './ApiUsage'

/** The usage children of the default slot, however the template wrapped them. */
function usagesOf(nodes: readonly VNode[]): VNode[] {
  return nodes.flatMap((node) => {
    if (node.type === Fragment && Array.isArray(node.children)) {
      return usagesOf(node.children as VNode[])
    }
    return (node.type as { name?: string }).name === USAGE_COMPONENT_NAME ? [node] : []
  })
}

function titleOf(node: VNode): string {
  return String(node.props?.title ?? '')
}

/**
 * The usages of a function as tabs: one tab per `ApiUsage` child. Switching a
 * tab swaps the whole usage, example and fields together. Every panel is in
 * the page; the first one is open on the server and on the client, so
 * hydration matches. The llms build gets one section per usage instead.
 */
export default defineComponent({
  name: 'KawaApiUsages',
  setup(_props, { slots }) {
    const active = shallowRef(0)
    const groupId = useId()
    const isSsgMarkdown = import.meta.env.SSG_MD

    function select(index: number): void {
      active.value = index
    }

    function handleKeydown(event: KeyboardEvent, index: number, count: number): void {
      const next = nextIndex(event.key, index, count)
      if (next === undefined) {
        return
      }
      event.preventDefault()
      select(next)
      ;(event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]').item(next).focus()
    }

    return () => {
      const usages = usagesOf(slots.default?.() ?? [])
      if (isSsgMarkdown) {
        return h('div', usages.flatMap(usage => [h('h3', titleOf(usage)), usage]))
      }
      return h('div', { class: 'kawa-api-usages' }, [
        h('div', { class: 'kawa-api-usages__tabs', role: 'tablist' }, usages.map((usage, index) => h('button', {
          'id': `${groupId}-tab-${index}`,
          'key': index,
          'type': 'button',
          'class': 'kawa-api-usages__tab',
          'role': 'tab',
          'aria-controls': `${groupId}-panel-${index}`,
          'aria-selected': active.value === index,
          'tabindex': active.value === index ? 0 : -1,
          'onClick': () => select(index),
          'onKeydown': (event: KeyboardEvent) => handleKeydown(event, index, usages.length),
        }, titleOf(usage)))),
        ...usages.map((usage, index) => h('div', {
          'id': `${groupId}-panel-${index}`,
          'key': index,
          'class': 'kawa-api-usages__panel',
          'role': 'tabpanel',
          'aria-labelledby': `${groupId}-tab-${index}`,
          'hidden': active.value !== index,
        }, [usage])),
      ])
    }
  },
})

function nextIndex(key: string, index: number, count: number): number | undefined {
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowUp':
      return (index - 1 + count) % count
    case 'ArrowRight':
    case 'ArrowDown':
      return (index + 1) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return undefined
  }
}
