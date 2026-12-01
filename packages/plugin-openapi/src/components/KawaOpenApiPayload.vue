<script setup lang="ts">
import type { PayloadData } from '../data/payload'
import { shallowRef } from 'vue'

const props = defineProps<{
  payload: PayloadData
  /** `{n}` stands for the version. */
  text?: { required: string, deprecated: string, defaultValue: string, since: string }
}>()

/** Index of the open line; nothing is open on the server or at first paint. */
const open = shallowRef<number>()

function toggle(index: number): void {
  if (props.payload.lines[index].doc !== undefined) {
    open.value = open.value === index ? undefined : index
  }
}

function onKeydown(event: KeyboardEvent, index: number): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    toggle(index)
  }
}

function since(version: string): string {
  return props.text?.since.replace('{n}', version) ?? version
}
</script>

<template>
  <div class="kawa-openapi-payload">
    <template v-for="(line, index) in payload.lines" :key="index">
      <div
        class="kawa-openapi-payload__line"
        :class="{
          'is-interactive': line.doc !== undefined,
          'is-open': open === index,
          'is-deprecated': line.deprecated,
        }"
        :role="line.doc !== undefined ? 'button' : undefined"
        :tabindex="line.doc !== undefined ? 0 : undefined"
        :aria-expanded="line.doc !== undefined ? open === index : undefined"
        @click="toggle(index)"
        @keydown="onKeydown($event, index)"
      >
        <span class="kawa-openapi-payload__code" :style="{ paddingInlineStart: `${line.indent * 2}ch` }"><template v-if="line.key !== undefined"><span class="kawa-openapi-payload__key">"{{ line.key }}"</span><span class="kawa-openapi-payload__punct">: </span></template><span
          :class="[`kawa-openapi-payload__${line.tone}`, line.mark !== undefined ? `kawa-openapi-mark kawa-openapi-mark--${line.mark < 0 ? 'input' : line.mark}` : '']"
        >{{ line.value }}</span><span v-if="line.comma" class="kawa-openapi-payload__punct">,</span></span>
        <span v-if="line.hint" class="kawa-openapi-payload__hint">
          {{ line.hint }}<span v-if="line.required" class="kawa-openapi-payload__required"> · {{ text?.required }}</span>
          <span v-if="line.since" class="kawa-openapi-badge kawa-openapi-badge--new">{{ since(line.since) }}</span>
          <span v-if="line.deprecated" class="kawa-openapi-badge kawa-openapi-badge--deprecated">{{ text?.deprecated }}</span>
        </span>
      </div>
      <div v-if="open === index && line.doc !== undefined" class="kawa-openapi-payload__doc">
        <div class="kawa-openapi-payload__path">
          <span>{{ payload.docs[line.doc].path }}</span>
          <span> · </span>
          <a v-if="payload.docs[line.doc].typeHref" :href="payload.docs[line.doc].typeHref">{{ payload.docs[line.doc].type }}</a>
          <span v-else>{{ payload.docs[line.doc].type }}</span>
          <span v-if="payload.docs[line.doc].required"> · {{ text?.required }}</span>
        </div>
        <div v-if="payload.docs[line.doc].descriptionHtml" class="kawa-openapi-payload__description" v-html="payload.docs[line.doc].descriptionHtml" />
        <ul v-if="payload.docs[line.doc].constraints.length || payload.docs[line.doc].defaultValue !== undefined" class="kawa-openapi-payload__notes">
          <li v-for="constraint in payload.docs[line.doc].constraints" :key="constraint">
            {{ constraint }}
          </li>
          <li v-if="payload.docs[line.doc].defaultValue !== undefined">
            {{ text?.defaultValue }} {{ payload.docs[line.doc].defaultValue }}
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>
