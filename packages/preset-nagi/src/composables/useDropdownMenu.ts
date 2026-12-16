import type { ShallowRef } from 'vue'
import { useRoute } from 'kawapress/client'
import { onUnmounted, shallowRef, watch } from 'vue'

/**
 * Open state of a nav bar dropdown: it closes on navigation, on a pointer
 * down outside `root`, and when the component unmounts.
 */
export function useDropdownMenu(
  root: Readonly<ShallowRef<HTMLElement | null>>,
): ShallowRef<boolean> {
  const route = useRoute()
  const open = shallowRef(false)

  watch(() => route.value.fullPath, () => {
    open.value = false
  })

  function onDocumentPointerDown(event: PointerEvent): void {
    if (!root.value?.contains(event.target as Node)) {
      open.value = false
    }
  }

  watch(open, (isOpen) => {
    if (import.meta.env.SSR) {
      return
    }
    if (isOpen) {
      document.addEventListener('pointerdown', onDocumentPointerDown)
      return
    }
    document.removeEventListener('pointerdown', onDocumentPointerDown)
  })

  onUnmounted(() => {
    if (!import.meta.env.SSR) {
      document.removeEventListener('pointerdown', onDocumentPointerDown)
    }
  })

  return open
}
