import { defineRuntimePlugin } from 'kawapress'
import './components/components.css'

/**
 * The components of the API pages are page components the Markdown plugin
 * imports into the pages that use them, so this runtime plugin only
 * contributes the styles they need from the first paint.
 */
export default defineRuntimePlugin({
  name: '@kawapress/plugin-typedoc',
  setup() {},
})
