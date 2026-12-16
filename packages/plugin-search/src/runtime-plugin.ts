import type { Router } from 'kawapress'
import { defineRuntimePlugin } from 'kawapress'
import Search from './components/Search.vue'
import { createSearchDocsTool } from './webmcp-tool'
import './search.css'

export default defineRuntimePlugin({
  name: '@kawapress/plugin-search',
  setup(api) {
    let router: Router | undefined
    api.webMcpTool(createSearchDocsTool(() => router?.currentRoute.value.path ?? '/'))
    api.router((value) => {
      router = value
    })
    api.prependToOutlet('layout.header.end', { id: 'trigger', component: Search })
    api.vueApp((app) => {
      app.component('KawaSearch', Search)
    })
  },
})
