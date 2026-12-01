<script setup lang="ts">
import type { EndpointData } from '../data/components'
import type { Rule } from './validate'
import { computed, reactive, shallowRef } from 'vue'
import KawaOpenApiPath from './KawaOpenApiPath.vue'
import { validate } from './validate'

const props = defineProps<{
  data: EndpointData
}>()

const isSsgMarkdown = import.meta.env.SSG_MD
const methodClass = computed(() => `kawa-openapi-method kawa-openapi-method--${props.data.method.toLowerCase()}`)

const copyState = shallowRef<'idle' | 'copied' | 'failed'>('idle')
async function copyCurl(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.data.curl ?? '')
    copyState.value = 'copied'
  }
  catch {
    copyState.value = 'failed'
  }
  setTimeout(() => {
    copyState.value = 'idle'
  }, 1500)
}

/* Try it: closed on the server and at first paint. */
const open = shallowRef(false)
const mode = shallowRef<'mock' | 'server'>('mock')
const sending = shallowRef(false)
const output = shallowRef<{ status: string, body: string, error: boolean }>()
const request = props.data.tryIt?.request
const pathValues = reactive(Object.fromEntries((request?.pathParams ?? []).map(item => [item.name, item.value])))
const queryValues = reactive(Object.fromEntries((request?.query ?? []).map(item => [item.name, item.value])))
const token = shallowRef('')
const body = shallowRef(request?.body === undefined ? '' : typeof request.body === 'string' ? request.body : JSON.stringify(request.body, null, 2))

function resolvedPath(): string {
  let path = request?.path ?? ''
  for (const [name, value] of Object.entries(pathValues)) {
    path = path.replaceAll(`{${name}}`, encodeURIComponent(value))
  }
  return path
}

async function send(): Promise<void> {
  const tryIt = props.data.tryIt
  if (!tryIt || !request) {
    return
  }
  let parsed: unknown
  if (request.body !== undefined && typeof request.body !== 'string') {
    try {
      parsed = body.value.trim() ? JSON.parse(body.value) : undefined
    }
    catch {
      output.value = { status: '400', body: props.data.text.invalidJson, error: true }
      return
    }
  }
  if (mode.value === 'mock') {
    const errors = request.body !== undefined && typeof request.body !== 'string'
      ? validate(parsed, tryIt.rule as Rule | undefined, tryIt.messages)
      : []
    output.value = errors.length
      ? { status: `400 · ${props.data.text.mock}`, body: `${props.data.text.validationFailed}\n${errors.map(error => `- ${error}`).join('\n')}`, error: true }
      : { status: `${tryIt.response?.status ?? '200'} · ${props.data.text.mock}`, body: tryIt.response?.body === undefined ? '' : JSON.stringify(tryIt.response.body, null, 2), error: false }
    return
  }
  sending.value = true
  try {
    const search = new URLSearchParams(Object.entries(queryValues).filter(([, value]) => value !== ''))
    const headers: Record<string, string> = {}
    if (request.contentType) {
      headers['Content-Type'] = request.contentType
    }
    if (request.auth && token.value) {
      if (request.auth.kind === 'bearer') {
        headers.Authorization = `Bearer ${token.value}`
      }
      else if (request.auth.kind === 'basic') {
        headers.Authorization = `Basic ${token.value}`
      }
      else if (request.auth.kind === 'header') {
        headers[request.auth.name] = token.value
      }
      else {
        search.set(request.auth.name, token.value)
      }
    }
    const query = search.toString()
    const response = await fetch(`${tryIt.server}${resolvedPath()}${query ? `?${query}` : ''}`, {
      method: request.method,
      headers,
      ...(request.body !== undefined ? { body: body.value } : {}),
    })
    const text = await response.text()
    let pretty = text
    try {
      pretty = JSON.stringify(JSON.parse(text), null, 2)
    }
    catch {}
    output.value = { status: `${response.status} ${response.statusText}`.trim(), body: pretty, error: !response.ok }
  }
  catch (error) {
    output.value = { status: 'Network error', body: String((error as Error).message ?? error), error: true }
  }
  finally {
    sending.value = false
  }
}
</script>

<template>
  <div v-if="isSsgMarkdown" data-kawa-ssg-md-raw>
    {{ `\n\n${data.markdown}\n\n` }}
  </div>
  <div v-else class="kawa-openapi-endpoint">
    <div class="kawa-openapi-endpoint__bar">
      <span :class="methodClass">{{ data.method }}</span>
      <code class="kawa-openapi-endpoint__path"><KawaOpenApiPath :path="data.path" /></code>
      <span class="kawa-openapi-endpoint__spacer" />
      <button v-if="data.curl" type="button" class="kawa-openapi-button" @click="copyCurl">
        {{ copyState === 'copied' ? data.text.copied : copyState === 'failed' ? data.text.copyFailed : data.text.copyCurl }}
      </button>
      <button v-if="data.tryIt" type="button" class="kawa-openapi-button kawa-openapi-button--primary" :aria-expanded="open" @click="open = !open">
        {{ data.text.tryIt }}
      </button>
    </div>
    <div v-if="data.deprecated || data.text.since || data.security.length" class="kawa-openapi-endpoint__meta">
      <span v-if="data.deprecated" class="kawa-openapi-badge kawa-openapi-badge--deprecated">{{ data.text.deprecated }}</span>
      <span v-if="data.text.since" class="kawa-openapi-badge kawa-openapi-badge--new">{{ data.text.since }}</span>
      <span v-if="data.security.length">{{ data.text.auth }}: <code v-for="name in data.security" :key="name">{{ name }}</code></span>
    </div>
    <div v-if="open && data.tryIt && request" class="kawa-openapi-try">
      <div class="kawa-openapi-try__head">
        <strong>{{ data.text.tryIt }}</strong>
        <div v-if="data.tryIt.server" class="kawa-openapi-segmented" role="group">
          <button type="button" :aria-pressed="mode === 'mock'" @click="mode = 'mock'">
            {{ data.text.mock }}
          </button>
          <button type="button" :aria-pressed="mode === 'server'" @click="mode = 'server'">
            {{ data.text.server }}
          </button>
        </div>
      </div>
      <p class="kawa-openapi-try__note">
        {{ mode === 'mock' ? data.text.mockNote : data.text.serverNote }}
      </p>
      <div v-if="request.pathParams.length || request.query.length || (request.auth && mode === 'server')" class="kawa-openapi-try__inputs">
        <label v-for="item in request.pathParams" :key="`path-${item.name}`">
          <span>{{ item.name }}</span>
          <input v-model="pathValues[item.name]" type="text" spellcheck="false">
        </label>
        <label v-for="item in request.query" :key="`query-${item.name}`">
          <span>?{{ item.name }}</span>
          <input v-model="queryValues[item.name]" type="text" spellcheck="false">
        </label>
        <label v-if="request.auth && mode === 'server'">
          <span>{{ data.text.token }}</span>
          <input v-model="token" type="password" autocomplete="off" spellcheck="false">
        </label>
      </div>
      <label v-if="request.body !== undefined" class="kawa-openapi-try__body">
        <span>{{ data.text.requestBody }}</span>
        <textarea v-model="body" spellcheck="false" rows="10" />
      </label>
      <div class="kawa-openapi-try__actions">
        <button type="button" class="kawa-openapi-button kawa-openapi-button--primary" :disabled="sending" @click="send">
          {{ sending ? data.text.sending : data.text.send }}
        </button>
        <code class="kawa-openapi-try__target">{{ request.method }} <KawaOpenApiPath :path="resolvedPath()" /></code>
      </div>
      <div class="kawa-openapi-try__output" :class="{ 'is-error': output?.error }" aria-live="polite">
        <template v-if="output">
          <div class="kawa-openapi-try__status">
            {{ output.status }}
          </div>
          <pre v-if="output.body">{{ output.body }}</pre>
        </template>
        <span v-else class="kawa-openapi-try__empty">{{ data.text.notSent }}</span>
      </div>
    </div>
  </div>
</template>
