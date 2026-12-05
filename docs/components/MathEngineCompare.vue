<script setup lang="ts">
import type { MathSample } from './math-engines.data'
import { computed } from 'vue'
// KaTeX's stylesheet and fonts, as the KaTeX plugin adds them to a page with math.
import '@kawapress/plugin-katex/styles'

const props = defineProps<{
  samples: MathSample[]
  locale: 'zhCN' | 'en'
}>()

const TEXT = {
  zhCN: { source: 'TeX', before: '正文中的 ', after: ' 与文字对齐。' },
  en: { source: 'TeX', before: 'In a sentence, ', after: ' sits on the text.' },
} as const

const text = computed(() => TEXT[props.locale])
</script>

<template>
  <div class="math-compare">
    <table>
      <thead>
        <tr>
          <th>{{ text.source }}</th>
          <th>KaTeX</th>
          <th>MathJax</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="sample in samples" :key="sample.tex">
          <td><code>{{ sample.tex }}</code></td>
          <td>
            <p v-if="!sample.display" class="math-compare__sentence">
              {{ text.before }}<span v-html="sample.katex" />{{ text.after }}
            </p>
            <div v-else v-html="sample.katex" />
          </td>
          <td>
            <p v-if="!sample.display" class="math-compare__sentence">
              {{ text.before }}<span v-html="sample.mathjax" />{{ text.after }}
            </p>
            <div v-else v-html="sample.mathjax" />
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.math-compare {
  overflow-x: auto;
}

.math-compare table {
  width: 100%;
}

.math-compare td {
  vertical-align: middle;
}

.math-compare td:first-child {
  width: 30%;
}

.math-compare__sentence {
  margin: 0;
}
</style>
