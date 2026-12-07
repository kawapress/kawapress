import { defineRuntimePlugin } from 'kawapress'
import { applyStoredAppearance } from './appearance'
import CareerTimeline from './components/CareerTimeline.vue'
import Footer from './components/Footer.vue'
import Header from './components/Header.vue'
import Layout from './components/Layout.vue'
import NotFound from './components/NotFound.vue'
import PostRows from './components/PostRows.vue'
import ProjectCards from './components/ProjectCards.vue'
import './theme.css'

if (!import.meta.env.SSR) {
  applyStoredAppearance()
}

export default defineRuntimePlugin({
  name: '@kawapress/preset-iori',
  setup(api) {
    api.vueApp((app) => {
      app.component('Layout', Layout)
      app.component('NotFound', NotFound)
      // Building blocks for custom layouts.
      app.component('IoriHeader', Header)
      app.component('IoriFooter', Footer)
      app.component('IoriPostRows', PostRows)
      app.component('IoriProjectCards', ProjectCards)
      app.component('IoriCareerTimeline', CareerTimeline)
    })
  },
})
