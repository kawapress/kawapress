import type { ComputedRef } from 'vue'
import type { ResolvedNagiTag } from '../tags'
import { useLocale } from 'kawapress/client'
import { computed } from 'vue'
import { resolveNagiTag } from '../tags'
import { useNagiThemeConfig } from './useNagiThemeConfig'

/** Turns a tag name into its text and color for the current locale and `themeConfig.tags`. */
export function useTagResolver(): ComputedRef<(name: string) => ResolvedNagiTag> {
  const theme = useNagiThemeConfig()
  const { locale } = useLocale()
  return computed(() => {
    const tags = theme.value.tags
    const lang = locale.value?.lang
    return name => resolveNagiTag(name, tags, lang)
  })
}
