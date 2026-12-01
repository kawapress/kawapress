<script setup lang="ts">
import type { JourneyData } from '../data/components'
import { onBeforeUnmount, shallowRef } from 'vue'
import KawaOpenApiPath from './KawaOpenApiPath.vue'
import KawaOpenApiPayload from './KawaOpenApiPayload.vue'

const props = defineProps<{
  data: JourneyData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD

/** -1 before a run; the number of finished steps during and after one. */
const finished = shallowRef(-1)
const running = shallowRef(false)
let timer: ReturnType<typeof setTimeout> | undefined

function run(): void {
  if (running.value) {
    return
  }
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  running.value = true
  finished.value = 0
  const next = (): void => {
    if (finished.value >= props.data.steps.length) {
      running.value = false
      return
    }
    timer = setTimeout(() => {
      finished.value++
      next()
    }, reduced ? 0 : 500)
  }
  next()
}

onBeforeUnmount(() => clearTimeout(timer))

function stateOf(index: number): 'pending' | 'running' | 'done' | 'idle' {
  if (finished.value < 0) {
    return 'idle'
  }
  return index < finished.value ? 'done' : index === finished.value && running.value ? 'running' : 'pending'
}

function markClass(mark: number): string {
  return `kawa-openapi-mark kawa-openapi-mark--${mark < 0 ? 'input' : mark}`
}
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <div v-else class="kawa-openapi-journey">
    <div class="kawa-openapi-journey__toolbar">
      <button type="button" class="kawa-openapi-button kawa-openapi-button--primary" :disabled="running" @click="run">
        {{ finished >= data.steps.length ? data.text.runAgain : data.text.run }}
      </button>
    </div>
    <ol class="kawa-openapi-journey__steps">
      <li v-for="step in data.steps" :key="step.id" class="kawa-openapi-journey__step" :class="`is-${stateOf(step.index)}`">
        <span class="kawa-openapi-journey__dot" aria-hidden="true">{{ stateOf(step.index) === 'done' ? '✓' : step.index + 1 }}</span>
        <div class="kawa-openapi-journey__card">
          <div class="kawa-openapi-journey__head">
            <span :class="`kawa-openapi-method kawa-openapi-method--${step.method.toLowerCase()}`">{{ step.method }}</span>
            <code><KawaOpenApiPath :path="step.path" /></code>
            <a :href="step.href" class="kawa-openapi-journey__title">{{ step.title }}</a>
            <span class="kawa-openapi-journey__spacer" />
            <span class="kawa-openapi-journey__state">
              {{ stateOf(step.index) === 'done' ? `${step.status} · ${data.text.done}` : stateOf(step.index) === 'running' ? data.text.running : stateOf(step.index) === 'pending' ? data.text.pending : '' }}
            </span>
          </div>
          <div v-if="step.descriptionHtml" class="kawa-openapi-journey__description" v-html="step.descriptionHtml" />
          <div v-if="step.flows.length" class="kawa-openapi-journey__flows">
            <span v-for="flow in step.flows" :key="flow.text" :class="markClass(flow.mark)">{{ flow.text }}</span>
          </div>
          <div v-if="step.parameters.length" class="kawa-openapi-journey__params">
            <span class="kawa-openapi-journey__label">{{ data.text.parameters }}</span>
            <code v-for="parameter in step.parameters" :key="parameter.name">{{ parameter.name }}=<span :class="parameter.mark !== undefined ? markClass(parameter.mark) : ''">{{ parameter.value }}</span></code>
          </div>
          <div class="kawa-openapi-journey__io">
            <div v-if="step.request">
              <div class="kawa-openapi-journey__label">
                {{ step.webhook ? data.text.receive : data.text.send }}
              </div>
              <KawaOpenApiPayload :payload="step.request" />
            </div>
            <div v-if="step.response">
              <div class="kawa-openapi-journey__label">
                {{ step.webhook ? data.text.respond : data.text.get }} · {{ step.status }}
              </div>
              <KawaOpenApiPayload :payload="step.response" />
            </div>
          </div>
        </div>
      </li>
    </ol>
  </div>
</template>
