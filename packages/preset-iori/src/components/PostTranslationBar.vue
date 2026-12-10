<script setup lang="ts">
import type { IoriTranslationConfig } from '../theme-config'
import type { TranslationListResponse, TranslationRequestBody, TranslationResponse } from '../translation'
import type { TranslationState } from '../translation-state'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useIoriTheme } from '../composables/useIori'
import { nextTranslationState, readTranslationResponse } from '../translation-state'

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
    const data = await res.json() as Partial<TranslationListResponse>
    availableLangs.value = Array.isArray(data.available) ? data.available : []
  }
  catch {
    // Without the API, as in a local preview, every language stays on offer.
  }
}

/** Shows what the API answered for `lang`, unless the reader picked another language meanwhile. */
async function settle(lang: string, request: () => Promise<Response>): Promise<void> {
  let response: TranslationResponse | undefined
  try {
    response = await readTranslationResponse(await request())
  }
  catch {
    response = undefined
  }
  if (selectedLang.value !== lang) {
    return
  }
  const next = nextTranslationState({ lang, label: labelFor(lang) }, response, state.value)
  setState(next)
  if (next.status === 'ready' && !availableLangs.value.includes(lang)) {
    availableLangs.value = [...availableLangs.value, lang]
  }
  if (next.status === 'translating') {
    schedulePoll(lang)
  }
}

function fetchTranslation(lang: string): Promise<void> {
  return settle(lang, () => fetch(`${endpoint.value}/${encodeURIComponent(lang)}?slug=${encodeURIComponent(props.slug)}`))
}

function schedulePoll(lang: string): void {
  clearPoll()
  pollTimer = setTimeout(() => {
    if (selectedLang.value === lang) {
      void fetchTranslation(lang)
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
  await fetchTranslation(lang)
}

async function requestTranslation(lang: string): Promise<void> {
  clearPoll()
  setState({ status: 'translating', lang, label: labelFor(lang), segments: {} })
  const body: TranslationRequestBody = { slug: props.slug, lang }
  await settle(lang, () => fetch(endpoint.value, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }))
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
