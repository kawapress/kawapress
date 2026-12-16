import type { PageMarkdownSite } from './webmcp-tool'
import { defineRuntimePlugin } from 'kawapress'
import { useLocale, useSite } from 'kawapress/client'
import LlmsActions from './components/LlmsActions.vue'
import SsgMarkdown from './components/SsgMarkdown.vue'
import SsgMarkdownRoot from './components/SsgMarkdownRoot.vue'
import {
  LLMS_ACTIONS_COMPONENT,
  SSG_MD_RAW_COMPONENT,
  SSG_MD_ROOT_COMPONENT,
} from './constants'
import { createGetPageTool } from './webmcp-tool'
import './styles.css'

export default defineRuntimePlugin({
  name: '@kawapress/plugin-llms',
  setup(api) {
    let readSite: (() => PageMarkdownSite) | undefined
    api.appendToOutlet('doc.under-title', { id: 'page-actions', component: LlmsActions })
    api.webMcpTool(createGetPageTool(() => readSite!()))
    api.vueApp((app) => {
      const [site, { locales }] = app.runWithContext(() => [useSite(), useLocale()] as const)
      readSite = () => ({
        base: site.value.base,
        localeKeys: locales.value.map(locale => locale.localeIndex),
      })
      app.component(LLMS_ACTIONS_COMPONENT, LlmsActions)
      app.component(SSG_MD_RAW_COMPONENT, SsgMarkdown)
      app.component(SSG_MD_ROOT_COMPONENT, SsgMarkdownRoot)
    })
  },
})
