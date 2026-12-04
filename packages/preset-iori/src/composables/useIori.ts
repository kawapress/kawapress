import type { ComputedRef } from 'vue'
import type { IoriPost } from '../post-entry'
import type { ResolvedIoriThemeConfig } from '../theme-config'
import { useLocale, usePageData, useSite, useThemeConfig } from 'kawapress/client'
import { posts as allPosts } from 'virtual:kawapress-iori-posts'
import { computed } from 'vue'
import { resolveIoriThemeConfig } from '../theme-config'

/** The theme config of iori for the current page, with defaults and labels for its language. */
export function useIoriTheme(): ComputedRef<ResolvedIoriThemeConfig> {
  const theme = useThemeConfig()
  const site = useSite()
  const { locale } = useLocale()
  return computed(() => resolveIoriThemeConfig(theme.value, {
    title: site.value.title,
    lang: locale.value?.lang ?? site.value.lang,
  }))
}

/**
 * Every post of the site, newest first, without bodies. A production build
 * leaves drafts out; the dev server keeps them.
 */
export function usePosts(): ComputedRef<readonly IoriPost[]> {
  return computed(() => allPosts)
}

export interface CurrentPost {
  /** The post of the current page, or `undefined` on a page that is not a post. */
  post: IoriPost | undefined
  /** The next older post. */
  previous: IoriPost | undefined
  /** The next newer post. */
  next: IoriPost | undefined
}

/** The post of the current page and its neighbours in date order. */
export function usePost(): ComputedRef<CurrentPost> {
  const page = usePageData()
  return computed(() => {
    const path = page.value?.path
    const index = allPosts.findIndex(post => post.route === path)
    if (index === -1) {
      return { post: undefined, previous: undefined, next: undefined }
    }
    return { post: allPosts[index], previous: allPosts[index + 1], next: allPosts[index - 1] }
  })
}
