import { defineRuntimePlugin } from 'kawapress'
import './components/openapi.css'

/**
 * The components of the OpenAPI pages are page components the Markdown
 * plugin imports into the pages that use them, so this runtime plugin only
 * contributes their styles from the first paint.
 */
export default defineRuntimePlugin({
  name: '@kawapress/plugin-openapi',
  setup() {},
})
