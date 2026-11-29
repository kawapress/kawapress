import { defineRuntimePlugin } from 'kawapress'
import './signature.css'

/**
 * `<ApiSignature>` is a page component the Markdown plugin imports into pages
 * that use it, so this runtime plugin only contributes the styles that the
 * server-rendered card needs from the first paint.
 */
export default defineRuntimePlugin({
  name: '@kawapress/plugin-typedoc',
  setup() {},
})
