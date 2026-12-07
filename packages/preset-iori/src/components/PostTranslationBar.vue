<script setup lang="ts">
import type { IoriTranslationConfig } from '../theme-config'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useIoriTheme } from '../composables/useIori'

export interface TranslatedPostPayload {
  lang: string
  label: string
  title?: string
  html: string
  model?: string
  updatedAt?: string
}

export type TranslationState
  = | { status: 'original' }
    | { status: 'loading', lang: string, label: string }
    | { status: 'missing', lang: string, label: string }
    | { status: 'translating', lang: string, label: string }
    | { status: 'ready', data: TranslatedPostPayload }
    | { status: 'error', lang: string, label: string, message?: string }

const props = defineProps<{
  slug: string
  config: IoriTranslationConfig
}>()

const emit = defineEmits<{
  change: [state: TranslationState]
}>()

const theme = useIoriTheme()
const selectedLang = ref<string>('original')
const availableLangs = ref<string[]>([])
const pendingLangs = ref<string[]>([])
const state = ref<TranslationState>({ status: 'original' })

let pollTimer: ReturnType<typeof setTimeout> | undefined

const endpoint = computed(() => props.config.endpoint.replace(/\/+$/, ''))
const sourceLabel = computed(() => props.config.sourceLabel ?? theme.value.labels.original)
const pollIntervalMs = computed(() => props.config.pollIntervalMs ?? 2500)

function clearPoll(): void {
  if (pollTimer !== undefined) {
    clearTimeout(pollTimer)
    pollTimer = undefined
  }
}

function setState(next: TranslationState): void {
  state.value = next
  emit('change', next)
}

function labelFor(code: string): string {
  return props.config.languages.find(item => item.code === code)?.label ?? code
}

async function refreshAvailability(): Promise<void> {
  if (!props.slug) {
    return
  }
  try {
    const res = await fetch(`${endpoint.value}?slug=${encodeURIComponent(props.slug)}`)
    if (!res.ok) {
      return
    }
    const data = await res.json() as { available?: string[], pending?: string[] }
    availableLangs.value = Array.isArray(data.available) ? data.available : []
    pendingLangs.value = Array.isArray(data.pending) ? data.pending : []
  }
  catch {
    // Silent fallback when the translation API is unavailable (e.g. offline preview).
  }
}

async function fetchTranslation(lang: string, allowPoll: boolean): Promise<void> {
  const label = labelFor(lang)
  try {
    const res = await fetch(`${endpoint.value}/${encodeURIComponent(lang)}?slug=${encodeURIComponent(props.slug)}`)
    if (res.status === 404) {
      setState({ status: 'missing', lang, label })
      return
    }
    if (!res.ok) {
      setState({ status: 'error', lang, label })
      return
    }
    const payload = await res.json() as {
      status?: 'ready' | 'translating' | 'missing' | 'error'
      title?: string
      html?: string
      model?: string
      updatedAt?: string
      message?: string
    }
    if (selectedLang.value !== lang) {
      return
    }
    if (payload.status === 'ready' && typeof payload.html === 'string') {
      clearPoll()
      if (!availableLangs.value.includes(lang)) {
        availableLangs.value = [...availableLangs.value, lang]
      }
      pendingLangs.value = pendingLangs.value.filter(code => code !== lang)
      setState({
        status: 'ready',
        data: {
          lang,
          label,
          title: payload.title,
          html: payload.html,
          model: payload.model,
          updatedAt: payload.updatedAt,
        },
      })
      return
    }
    if (payload.status === 'translating') {
      setState({ status: 'translating', lang, label })
      if (allowPoll) {
        schedulePoll(lang)
      }
      return
    }
    if (payload.status === 'missing') {
      setState({ status: 'missing', lang, label })
      return
    }
    setState({ status: 'error', lang, label, message: payload.message })
  }
  catch {
    if (selectedLang.value === lang) {
      setState({ status: 'error', lang, label })
    }
  }
}

function schedulePoll(lang: string): void {
  clearPoll()
  pollTimer = setTimeout(() => {
    if (selectedLang.value === lang) {
      void fetchTranslation(lang, true)
    }
  }, pollIntervalMs.value)
}

async function selectLanguage(lang: string): Promise<void> {
  clearPoll()
  selectedLang.value = lang
  if (lang === 'original') {
    setState({ status: 'original' })
    return
  }
  setState({ status: 'loading', lang, label: labelFor(lang) })
  await fetchTranslation(lang, true)
}

async function requestTranslation(lang: string): Promise<void> {
  const label = labelFor(lang)
  clearPoll()
  setState({ status: 'translating', lang, label })
  try {
    const res = await fetch(endpoint.value, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: props.slug, lang }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { message?: string }
      setState({ status: 'error', lang, label, message: err.message })
      return
    }
    const payload = await res.json() as {
      status?: 'ready' | 'translating' | 'error'
      title?: string
      html?: string
      model?: string
      updatedAt?: string
      message?: string
    }
    if (selectedLang.value !== lang) {
      return
    }
    if (payload.status === 'ready' && typeof payload.html === 'string') {
      if (!availableLangs.value.includes(lang)) {
        availableLangs.value = [...availableLangs.value, lang]
      }
      setState({
        status: 'ready',
        data: {
          lang,
          label,
          title: payload.title,
          html: payload.html,
          model: payload.model,
          updatedAt: payload.updatedAt,
        },
      })
      return
    }
    if (payload.status === 'translating') {
      if (!pendingLangs.value.includes(lang)) {
        pendingLangs.value = [...pendingLangs.value, lang]
      }
      schedulePoll(lang)
      return
    }
    setState({ status: 'error', lang, label, message: payload.message })
  }
  catch {
    if (selectedLang.value === lang) {
      setState({ status: 'error', lang, label })
    }
  }
}

function onSelectChange(event: Event): void {
  const target = event.target as HTMLSelectElement
  void selectLanguage(target.value)
}

function resetToOriginal(): void {
  void selectLanguage('original')
}

defineExpose({
  requestTranslation,
  resetToOriginal,
})

watch(() => props.slug, () => {
  clearPoll()
  selectedLang.value = 'original'
  availableLangs.value = []
  pendingLangs.value = []
  setState({ status: 'original' })
  void refreshAvailability()
})

onMounted(() => {
  void refreshAvailability()
})

onBeforeUnmount(clearPoll)
</script>

<template>
  <label class="iori-translate-picker" :aria-label="theme.labels.translate">
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <path d="M2.2 8h11.6M8 2a9.5 9.5 0 0 1 0 12M8 2a9.5 9.5 0 0 0 0 12" />
    </svg>
    <select :value="selectedLang" class="iori-translate-picker__select" @change="onSelectChange">
      <option value="original">{{ sourceLabel }}</option>
      <option v-for="item in config.languages" :key="item.code" :value="item.code">
        {{ item.label }}{{ availableLangs.includes(item.code) ? '' : ' +' }}
      </option>
    </select>
  </label>
</template>
