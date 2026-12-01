<script setup lang="ts">
import type { JourneyData, JourneyStepData } from '../data/components'
import type { CodeStep, JourneyExpression, Line, Values } from './journey'
import { computed, onBeforeUnmount, reactive, shallowRef } from 'vue'
import { curlScript, evaluate, EXPRESSION_KEY, javascriptScript, mockResponse, readPointer, resolve, templateLines, valueLines } from './journey'
import { validate } from './validate'

const props = defineProps<{
  data: JourneyData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD

interface Result {
  ok: boolean
  status: string
  path: string
  body?: unknown
  /** Why the request could not work. */
  problems: string[]
  missing: string[]
}

const text = props.data.text
function fill(template: string, values: Record<string, string | number>): string {
  return template.replaceAll(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}

/* ------------------------------------------------------------------- state */

const inputText = reactive<Record<string, string>>(Object.fromEntries(
  props.data.inputs.map(input => [input.name, typeof input.value === 'string' ? input.value : JSON.stringify(input.value)]),
))
const outputs = reactive<Record<string, unknown>>({})
const results = reactive<Record<number, Result>>({})
const opened = reactive<Record<number, boolean>>({})
const log = shallowRef<{ kind: 'request' | 'response' | 'error', text: string }[]>([])
const landed = shallowRef('')
const notice = shallowRef('')
const running = shallowRef(false)
const language = shallowRef<'curl' | 'javascript'>('curl')
const copyState = shallowRef<'idle' | 'copied' | 'failed'>('idle')
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))

const stepIndex = new Map(props.data.steps.map(step => [step.id, step.index]))
const outputList = props.data.steps.flatMap(step => step.outputs.map(output => ({ ...output, step: step.index })))

function inputValue(name: string): unknown {
  const original = props.data.inputs.find(input => input.name === name)?.value
  const raw = inputText[name] ?? ''
  if (typeof original === 'string') {
    return raw
  }
  try {
    return JSON.parse(raw)
  }
  catch {
    return raw
  }
}

const values = computed<Values>(() => ({
  inputs: Object.fromEntries(props.data.inputs.map(input => [input.name, inputValue(input.name)])),
  outputs,
}))

const doneCount = computed(() => props.data.steps.filter(step => results[step.index]?.ok).length)
const next = computed(() => props.data.steps.find(step => !results[step.index]?.ok)?.index ?? -1)
const passed = computed(() => props.data.steps.reduce((count, step) => count + step.needs.length, 0))

/* -------------------------------------------------------------------- send */

function stepLabel(key: string): string {
  return fill(text.stepRef, { n: (stepIndex.get(key.split('.')[0]) ?? 0) + 1 })
}

function nameOf(key: string): string {
  return key.startsWith('input:') ? key.slice(6) : key.split('.').slice(1).join('.')
}

function pathOf(step: JourneyStepData): { path: string, missing: Set<string> } {
  const missing = new Set<string>()
  const path = step.path.replaceAll(/\{([^}]+)\}/g, (whole, name: string) => {
    const parameter = step.parameters.find(item => item.in === 'path' && item.name === name)
    if (!parameter) {
      return whole
    }
    const value = evaluate({ [EXPRESSION_KEY]: parameter.value }, values.value, missing)
    return value === undefined ? whole : encodeURIComponent(String(value))
  })
  return { path, missing }
}

function errorOf(step: JourneyStepData, prefer: string[]): { status: string, body?: unknown } {
  return step.errors.find(error => prefer.includes(error.status)) ?? step.errors[0] ?? { status: '4XX' }
}

function send(index: number): void {
  const step = props.data.steps[index]
  const { path, missing: pathMissing } = pathOf(step)
  const missing = new Set(pathMissing)
  for (const parameter of step.parameters.filter(item => item.in !== 'path')) {
    evaluate({ [EXPRESSION_KEY]: parameter.value }, values.value, missing)
  }
  const body = step.body === undefined ? undefined : evaluate(step.body, values.value, missing)
  log.value = [...log.value, { kind: 'request', text: `${step.method} ${path}` }]
  notice.value = ''

  let result: Result
  if (missing.size) {
    const keys = [...missing]
    const error = errorOf(step, pathMissing.size ? ['404'] : ['422', '400'])
    result = {
      ok: false,
      status: error.status,
      path,
      ...(error.body !== undefined ? { body: error.body } : {}),
      missing: keys,
      problems: [fill(text.missing, { names: keys.map(nameOf).join(text.separator), steps: [...new Set(keys.filter(key => !key.startsWith('input:')).map(stepLabel))].join(text.separator) })],
    }
  }
  else {
    const problems = step.rule && body !== undefined ? validate(body, step.rule, props.data.messages) : []
    if (problems.length) {
      const error = errorOf(step, ['422', '400'])
      result = { ok: false, status: error.status, path, ...(error.body !== undefined ? { body: error.body } : {}), missing: [], problems: [text.invalid, ...problems] }
    }
    else {
      const response = mockResponse(step.response, body)
      for (const output of step.outputs) {
        outputs[output.key] = readPointer(response, output.pointer)
        landed.value = output.key
      }
      result = { ok: true, status: step.status, path, ...(response !== undefined ? { body: response } : {}), missing: [], problems: [] }
    }
  }
  results[index] = result
  log.value = [...log.value, { kind: result.ok ? 'response' : 'error', text: result.status }]
}

function clear(): void {
  clearTimeout(timer)
  running.value = false
  for (const key of Object.keys(outputs)) {
    delete outputs[key]
  }
  for (const key of Object.keys(results)) {
    delete results[Number(key)]
  }
  log.value = []
  landed.value = ''
  notice.value = ''
}

function runAll(): void {
  clear()
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  running.value = true
  const step = (index: number): void => {
    if (index >= props.data.steps.length) {
      running.value = false
      return
    }
    send(index)
    if (!results[index]?.ok) {
      running.value = false
      return
    }
    timer = setTimeout(step, reduced ? 0 : 450, index + 1)
  }
  step(0)
}

function editInput(name: string, value: string): void {
  inputText[name] = value
  if (log.value.length) {
    clear()
    notice.value = text.inputsChanged
  }
}

/* ----------------------------------------------------------------- display */

function requestLines(step: JourneyStepData): Line[] {
  return templateLines(step.body, { values: values.value, marks: props.data.marks })
}

function responseLines(step: JourneyStepData): Line[] {
  const result = results[step.index]
  if (!result || result.body === undefined) {
    return []
  }
  const outlines = result.ok ? Object.fromEntries(step.outputs.map(output => [output.pointer, props.data.marks[output.key] ?? 0])) : {}
  return valueLines(result.body, { values: values.value, marks: props.data.marks, outlines })
}

/** The path split into text and parameter slots. */
function pathParts(step: JourneyStepData): { text: string, slot?: ReturnType<typeof resolve> }[] {
  return step.path.split(/(\{[^}]+\})/).filter(Boolean).map((part) => {
    const parameter = part.startsWith('{') ? step.parameters.find(item => item.in === 'path' && item.name === part.slice(1, -1)) : undefined
    return parameter ? { text: part, slot: resolve(parameter.value, values.value) } : { text: part }
  })
}

function otherParameters(step: JourneyStepData): { name: string, in: string, slot: ReturnType<typeof resolve> }[] {
  return step.parameters.filter(item => item.in !== 'path').map(item => ({ name: item.name, in: item.in, slot: resolve(item.value, values.value) }))
}

function tokenClass(token: Line[number]): string[] {
  const classes = token.kind.split(' ').map(kind => `kawa-openapi-journey__t--${kind}`)
  if (token.mark !== undefined) {
    classes.push(`kawa-openapi-mark kawa-openapi-mark--${token.mark}`)
  }
  return classes
}

function tokenTitle(token: Line[number]): string | undefined {
  if (!token.slot) {
    return undefined
  }
  return token.slot.startsWith('input:')
    ? fill(text.fromInput, { name: token.slot.slice(6) })
    : fill(text.fromStep, { name: nameOf(token.slot), n: (stepIndex.get(token.slot.split('.')[0]) ?? 0) + 1 })
}

function slotClass(slot: ReturnType<typeof resolve>): string[] {
  if (slot.missing) {
    return ['kawa-openapi-journey__t--missing']
  }
  if (slot.key.startsWith('input:')) {
    return ['kawa-openapi-journey__t--input']
  }
  const mark = props.data.marks[slot.key]
  return mark === undefined ? [] : ['kawa-openapi-journey__t--output', `kawa-openapi-mark kawa-openapi-mark--${mark}`]
}

function slotText(slot: ReturnType<typeof resolve>): string {
  return slot.missing ? `${slot.name}: ${text.missingValue}` : typeof slot.value === 'string' ? slot.value : JSON.stringify(slot.value)
}

function slotTitle(slot: ReturnType<typeof resolve>): string | undefined {
  if (!slot.key) {
    return undefined
  }
  return slot.key.startsWith('input:') ? fill(text.fromInput, { name: slot.name }) : fill(text.fromStep, { name: slot.name, n: (stepIndex.get(slot.key.split('.')[0]) ?? 0) + 1 })
}

function flows(step: JourneyStepData): { text: string, mark?: number }[] {
  return step.needs.map(key => ({ text: fill(text.fromStep, { name: nameOf(key), n: (stepIndex.get(key.split('.')[0]) ?? 0) + 1 }), mark: props.data.marks[key] }))
}

function summaryOf(step: JourneyStepData): string {
  const result = results[step.index]
  if (!result) {
    return ''
  }
  if (!result.ok) {
    return result.status
  }
  const output = step.outputs[0]
  return output ? `${output.name} = ${String(outputs[output.key])}` : result.status
}

function isOpen(step: JourneyStepData): boolean {
  return step.index === next.value || (results[step.index] !== undefined && !results[step.index].ok) || Boolean(opened[step.index])
}

/* -------------------------------------------------------------------- code */

const code = computed(() => {
  const steps: CodeStep[] = props.data.steps.map(step => ({
    id: step.id,
    method: step.method,
    path: step.path,
    webhook: step.webhook,
    auth: step.auth,
    parameters: step.parameters.map(parameter => ({ name: parameter.name, in: parameter.in, value: parameter.value as JourneyExpression })),
    ...(step.body !== undefined ? { body: step.body } : {}),
    outputs: step.outputs,
  }))
  const inputs = props.data.inputs.map(input => ({ name: input.name, value: inputValue(input.name) }))
  const comment = (step: CodeStep, index: number): string => step.webhook
    ? fill(text.waitWebhook, { name: step.path })
    : fill(text.step, { n: index + 1, title: props.data.steps[index].title })
  return language.value === 'curl'
    ? curlScript(props.data.base, inputs, steps, comment)
    : javascriptScript(props.data.base, inputs, steps, comment)
})

async function copyCode(): Promise<void> {
  try {
    await navigator.clipboard.writeText(code.value)
    copyState.value = 'copied'
  }
  catch {
    copyState.value = 'failed'
  }
  timer = setTimeout(() => (copyState.value = 'idle'), 1600)
}
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <div v-else class="kawa-openapi-journey">
    <div class="kawa-openapi-journey__toolbar">
      <button type="button" class="kawa-openapi-button kawa-openapi-button--primary" :disabled="next < 0 || running" @click="send(next)">
        {{ next < 0 ? text.allDone : fill(text.sendStep, { n: next + 1 }) }}
      </button>
      <button type="button" class="kawa-openapi-button" :disabled="running" @click="runAll">
        {{ text.runAll }}
      </button>
      <button type="button" class="kawa-openapi-button" :disabled="!log.length" @click="clear">
        {{ text.reset }}
      </button>
      <span class="kawa-openapi-journey__spacer" />
      <span class="kawa-openapi-journey__progress" aria-live="polite">{{ notice || fill(text.progress, { n: doneCount, total: data.steps.length }) }}</span>
    </div>

    <div class="kawa-openapi-journey__console">
      <aside class="kawa-openapi-journey__side">
        <div class="kawa-openapi-journey__panel">
          <div class="kawa-openapi-journey__panel-title">
            {{ text.values }}
          </div>
          <label v-for="input in data.inputs" :key="input.name" class="kawa-openapi-journey__value is-input">
            <span class="kawa-openapi-journey__value-name">{{ input.name }} <small>{{ text.input }}</small></span>
            <input :value="inputText[input.name]" type="text" spellcheck="false" :title="input.description || undefined" @input="editInput(input.name, ($event.target as HTMLInputElement).value)">
          </label>
          <div
            v-for="output in outputList"
            :key="output.key"
            class="kawa-openapi-journey__value"
            :class="[outputs[output.key] === undefined ? 'is-empty' : `kawa-openapi-mark kawa-openapi-mark--${data.marks[output.key] ?? 0}`, landed === output.key ? 'is-landed' : '']"
          >
            <span class="kawa-openapi-journey__value-name">{{ output.name }}</span>
            <span v-if="outputs[output.key] !== undefined" class="kawa-openapi-journey__value-text">{{ typeof outputs[output.key] === 'string' ? outputs[output.key] : JSON.stringify(outputs[output.key]) }}</span>
            <span v-else class="kawa-openapi-journey__value-wait">{{ fill(text.waiting, { n: output.step + 1 }) }}</span>
            <small>{{ fill(text.fromResponse, { n: output.step + 1, pointer: `body${output.pointer.replaceAll('/', '.')}` }) }}</small>
          </div>
        </div>
        <div class="kawa-openapi-journey__panel">
          <div class="kawa-openapi-journey__panel-title">
            {{ text.calls }}
          </div>
          <div class="kawa-openapi-journey__log">
            <span class="kawa-openapi-journey__lane">{{ text.client }}</span>
            <span class="kawa-openapi-journey__lane">{{ text.server }}</span>
            <template v-if="log.length">
              <div v-for="(entry, position) in log" :key="position" class="kawa-openapi-journey__call" :class="`is-${entry.kind}`">
                <span>{{ entry.text }}</span>
              </div>
            </template>
            <div v-else class="kawa-openapi-journey__no-calls">
              {{ text.noCalls }}
            </div>
          </div>
        </div>
      </aside>

      <ol class="kawa-openapi-journey__steps">
        <li
          v-for="step in data.steps"
          :key="step.id"
          class="kawa-openapi-journey__step"
          :class="{ 'is-current': step.index === next, 'is-done': results[step.index]?.ok, 'is-failed': results[step.index] && !results[step.index].ok }"
        >
          <div class="kawa-openapi-journey__head">
            <span class="kawa-openapi-journey__dot" aria-hidden="true">{{ results[step.index]?.ok ? '✓' : step.index + 1 }}</span>
            <span :class="`kawa-openapi-method kawa-openapi-method--${step.method.toLowerCase()}`">{{ step.method }}</span>
            <span class="kawa-openapi-journey__path">{{ step.path }}</span>
            <a :href="step.href" class="kawa-openapi-journey__title">{{ step.title }}</a>
            <span class="kawa-openapi-journey__summary">{{ summaryOf(step) }}</span>
          </div>
          <div v-if="isOpen(step)" class="kawa-openapi-journey__body">
            <div v-if="step.descriptionHtml" class="kawa-openapi-journey__description" v-html="step.descriptionHtml" />
            <div v-if="step.needs.length" class="kawa-openapi-journey__flows">
              <span v-for="flow in flows(step)" :key="flow.text" :class="flow.mark !== undefined ? `kawa-openapi-mark kawa-openapi-mark--${flow.mark}` : ''">← {{ flow.text }}</span>
            </div>
            <div class="kawa-openapi-journey__io">
              <div class="kawa-openapi-journey__box">
                <div class="kawa-openapi-journey__box-title">
                  {{ step.webhook ? data.text.receive : text.request }}
                </div>
                <pre><code><span :class="`kawa-openapi-method kawa-openapi-method--${step.method.toLowerCase()}`">{{ step.method }}</span> <template v-for="(part, position) in pathParts(step)" :key="position"><span v-if="part.slot" :class="slotClass(part.slot)" :title="slotTitle(part.slot)">{{ slotText(part.slot) }}</span><template v-else>{{ part.text }}</template></template><template v-for="parameter in otherParameters(step)" :key="parameter.name">{{ `\n${parameter.in === 'query' ? '?' : ''}${parameter.name}${parameter.in === 'query' ? '=' : ': '}` }}<span :class="slotClass(parameter.slot)" :title="slotTitle(parameter.slot)">{{ slotText(parameter.slot) }}</span></template>{{ '\n\n' }}<template v-if="step.body !== undefined"><template v-for="(line, row) in requestLines(step)" :key="row"><span v-for="(token, column) in line" :key="column" :class="tokenClass(token)" :title="tokenTitle(token)">{{ token.kind === 'missing' ? `${token.text}: ${text.missingValue}` : token.text }}</span>{{ '\n' }}</template></template><span v-else class="kawa-openapi-journey__t--note">{{ text.noBody }}</span></code></pre>
              </div>
              <div class="kawa-openapi-journey__box">
                <div class="kawa-openapi-journey__box-title">
                  {{ text.response }}<template v-if="!results[step.index]">
                    · {{ text.notSent }}
                  </template>
                </div>
                <pre v-if="results[step.index]"><code><span :class="results[step.index].ok ? 'kawa-openapi-journey__t--ok' : 'kawa-openapi-journey__t--error'">{{ results[step.index].status }}</span>{{ '\n\n' }}<template v-if="results[step.index].body !== undefined"><template v-for="(line, row) in responseLines(step)" :key="row"><span v-for="(token, column) in line" :key="column" :class="tokenClass(token)">{{ token.text }}</span>{{ '\n' }}</template></template><span v-else class="kawa-openapi-journey__t--note">{{ results[step.index].ok ? text.noResponse : text.noExample }}</span></code></pre>
              </div>
            </div>
            <div v-if="results[step.index] && !results[step.index].ok" class="kawa-openapi-journey__problem" role="alert">
              <div v-for="problem in results[step.index].problems" :key="problem">
                {{ problem }}
              </div>
            </div>
            <div class="kawa-openapi-journey__actions">
              <button
                type="button"
                class="kawa-openapi-button"
                :class="{ 'kawa-openapi-button--primary': step.index === next, 'kawa-openapi-button--ghost': step.index > next && next >= 0 }"
                :disabled="running"
                @click="send(step.index)"
              >
                {{ results[step.index]?.ok ? text.sendAgain : step.index > next && next >= 0 ? text.tryAhead : step.webhook ? text.receive : text.sendThis }}
              </button>
              <button v-if="opened[step.index]" type="button" class="kawa-openapi-button kawa-openapi-button--ghost" @click="opened[step.index] = false">
                {{ text.hide }}
              </button>
            </div>
          </div>
          <div v-else class="kawa-openapi-journey__closed">
            <template v-if="results[step.index]?.ok">
              <button type="button" class="kawa-openapi-button kawa-openapi-button--ghost" @click="opened[step.index] = true">
                {{ text.show }}
              </button>
            </template>
            <template v-else>
              {{ text.waitEarlier }}
              <button type="button" class="kawa-openapi-button kawa-openapi-button--ghost" @click="opened[step.index] = true">
                {{ text.openEarly }}
              </button>
            </template>
          </div>
        </li>
      </ol>
    </div>

    <div v-if="next < 0" class="kawa-openapi-journey__finish">
      <div class="kawa-openapi-journey__finish-head">
        <strong>{{ text.finished }}</strong>
        <span>{{ fill(text.summary, { calls: data.steps.length, values: passed }) }}</span>
      </div>
      <div class="kawa-openapi-journey__code-bar">
        <span>{{ text.code }}</span>
        <span class="kawa-openapi-journey__spacer" />
        <div class="kawa-openapi-segmented" role="group">
          <button type="button" :aria-pressed="language === 'curl'" @click="language = 'curl'">
            curl
          </button>
          <button type="button" :aria-pressed="language === 'javascript'" @click="language = 'javascript'">
            JavaScript
          </button>
        </div>
        <button type="button" class="kawa-openapi-button" @click="copyCode">
          {{ copyState === 'copied' ? text.copied : copyState === 'failed' ? text.copyFailed : text.copy }}
        </button>
      </div>
      <pre class="kawa-openapi-journey__code"><code>{{ code }}</code></pre>
    </div>
  </div>
</template>
