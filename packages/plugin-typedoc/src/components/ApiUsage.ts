import { defineComponent } from 'vue'

/** The name `ApiUsages` looks for among its children. */
export const USAGE_COMPONENT_NAME = 'KawaApiUsage'

/**
 * One usage of a function: its title and the Markdown content the generated
 * page writes inside it. `ApiUsages` turns the title into a tab.
 */
export default defineComponent({
  name: USAGE_COMPONENT_NAME,
  props: {
    title: { type: String, required: true },
  },
  setup(_props, { slots }) {
    return () => slots.default?.()
  },
})
