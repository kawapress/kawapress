import { defineRuntimePlugin } from 'kawapress'
import { applyStoredAppearance } from './appearance'
import Footer from './components/Footer.vue'
import Layout from './components/Layout.vue'
import NavBar from './components/NavBar.vue'
import NotFound from './components/NotFound.vue'
import PageTags from './components/PageTags.vue'
import Sidebar from './components/Sidebar.vue'
import { applyStoredSidebarWidth } from './sidebar-width'
import './theme.css'

if (!import.meta.env.SSR) {
  applyStoredAppearance()
  applyStoredSidebarWidth()
}

export default defineRuntimePlugin({
  name: '@kawapress/preset-nagi',
  setup(api) {
    api.appendToOutlet('doc.title.end', { id: 'page-tags', component: PageTags })
    api.vueApp((app) => {
      app.component('Layout', Layout)
      app.component('Footer', Footer)
      app.component('NavBar', NavBar)
      app.component('NotFound', NotFound)
      app.component('Sidebar', Sidebar)
    })
  },
})
