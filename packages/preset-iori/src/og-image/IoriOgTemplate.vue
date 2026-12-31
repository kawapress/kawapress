<script setup lang="ts">
// iori · Open Graph card (1200 × 630): "暗房映画", a darkroom cinema still.
// Rendered by @kawapress/plugin-og-image through satori, which reads a subset
// of CSS: inline styles only, every element holding more than one child needs
// `display: flex`, and every <img> needs an explicit width and height.
//
// Two compositions share one masthead, kicker row and footer:
//   - cover:     the page's `cover` full-bleed under a directional scrim
//   - coverless: warm obsidian canvas, inner hairline frame, lens-ring motif
// The bottom-left corner stays empty: X lays its domain pill over it.
//
// Every text comes from the site and the page; iori passes its theme settings
// (`siteDescription`, `brandText`, `brandInitial`, `author`, `accent`,
// `sectionLabel`) beside the props of the plugin.

const props = withDefaults(defineProps<{
  title: string
  description?: string
  siteTitle: string
  lang?: string
  routePath: string
  url: string
  logo?: string
  frontmatter?: Record<string, unknown>
  siteDescription?: string
  brandText?: string
  brandInitial?: string
  author?: string
  accent?: string
  sectionLabel?: string
}>(), {
  description: '',
  lang: 'en',
  logo: '',
  frontmatter: () => ({}),
  siteDescription: '',
  brandText: '',
  brandInitial: '',
  author: '',
  accent: '#f08a65',
  sectionLabel: '',
})

// iori dark palette
const OBSIDIAN = '#111110'
const IVORY = '#f5f3ee'
const MUTED = '#a3a19b'
const FAINT = '#8b8983'
const DEFAULT_ACCENT = '#f08a65'

const ACCENT = props.accent.trim() || DEFAULT_ACCENT

/** The accent at an opacity; iori's accent stands in for colors that are not hex or rgb(). */
function tint(alpha: number): string {
  const hex = ACCENT.match(/^#([\da-f]{3,8})$/i)?.[1]
  if (hex && (hex.length === 3 || hex.length === 6 || hex.length === 4 || hex.length === 8)) {
    const full = hex.length <= 4 ? [...hex].map(digit => digit + digit).join('') : hex
    const [r, g, b] = [0, 2, 4].map(start => Number.parseInt(full.slice(start, start + 2), 16))
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }
  const rgb = ACCENT.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i)
  if (rgb) {
    return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`
  }
  return `rgba(240, 138, 101, ${alpha})`
}

const DOMAIN = props.url.replace(/^https?:\/\//, '').replace(/\/.*$/, '')
const AUTHOR = props.author.trim()
const BRAND = props.brandText.trim()
const INITIAL = props.logo ? '' : [...props.brandInitial.trim()].slice(0, 2).join('')
// The masthead reads as a line, not a sentence: drop one closing full stop.
const TAGLINE = props.siteDescription.trim().replace(/[。．.]$/u, '')

const fm = props.frontmatter ?? {}

// ---- cover: `cover: /a.jpg` or `cover: { src, position }` ----
interface Cover { src: string, position: string }
/** Site paths and absolute URLs only: those are the ones the card can load. */
function loadableSrc(src: string): string | undefined {
  if (/^https?:\/\//i.test(src)) {
    return src
  }
  // A local image is read from disk, where `?v=2` and `#x` mean nothing.
  const path = src.replace(/[?#].*$/, '')
  return path.startsWith('/') && !path.startsWith('//') && /\.(?:png|jpe?g|gif|webp|svg)$/i.test(path) ? path : undefined
}
function readCover(value: unknown): Cover | undefined {
  const raw = typeof value === 'string'
    ? { src: value, position: undefined }
    : value && typeof value === 'object' ? value as { src?: unknown, position?: unknown } : undefined
  const src = loadableSrc(typeof raw?.src === 'string' ? raw.src.trim() : '')
  if (!src) {
    return undefined
  }
  const position = typeof raw?.position === 'string' && raw.position.trim() ? raw.position.trim() : 'center'
  return { src, position }
}
const cover = readCover(fm.cover)

// ---- the page's own summary only, never the site tagline again ----
const description = typeof fm.description === 'string' ? fm.description.trim() : ''

// ---- kicker row: date + tags for posts, a small-caps label for site sections ----
function readDate(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`
    }
  }
  return ''
}
function shorten(text: string, max: number): string {
  const chars = [...text]
  return chars.length > max ? `${chars.slice(0, max - 1).join('').trimEnd()}…` : text
}
const date = readDate(fm.date)
const tags = (Array.isArray(fm.tags) ? fm.tags : [])
  .filter((tag): tag is string => typeof tag === 'string' && tag.trim() !== '')
  .slice(0, 3)
  .map(tag => shorten(tag.trim(), 18))
const label = date || tags.length > 0 ? '' : props.sectionLabel.trim()

// ---- title sizing: estimate the rendered width, prefer one line, keep it big ----
const WIDE_RE = /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/u
const NARROW_RE = /[ilIj.,:;'!|()[\]1]/
function measure(text: string): number {
  let em = 0
  for (const char of text) {
    em += WIDE_RE.test(char) ? 1 : char === ' ' ? 0.27 : NARROW_RE.test(char) ? 0.3 : /[A-Z0-9]/.test(char) ? 0.66 : 0.55
  }
  return em
}

const TITLE_WIDTH = cover ? 610 : 900
const ONE_LINE = [104, 96, 88, 80, 72, 66]
const MULTI_LINE = cover ? [68, 62, 56, 50] : [80, 72, 64, 58, 52]
const PAUSE_RE = /[，。！？；：、,!?;:]/

interface TitleLayout { lines: string[], size: number, clamp: number, balance: boolean }
function layoutTitle(text: string): TitleLayout {
  const em = measure(text)
  const single = ONE_LINE.find(size => em * size <= TITLE_WIDTH)
  const chars = [...text]
  // A CJK sentence with a natural pause near its middle reads better broken
  // there than shrunk onto one line: 你好，旅行者！ / 欢迎来到这里。
  if (!single || single < ONE_LINE[2]) {
    let best = -1
    chars.forEach((char, index) => {
      const ratio = (index + 1) / chars.length
      if (index < chars.length - 1 && PAUSE_RE.test(char) && ratio > 0.34 && ratio < 0.66
        && (best < 0 || Math.abs(ratio - 0.5) < Math.abs((best + 1) / chars.length - 0.5))) {
        best = index
      }
    })
    if (best >= 0) {
      const lines = [chars.slice(0, best + 1).join(''), chars.slice(best + 1).join('').trim()]
      const widest = Math.max(...lines.map(measure))
      const size = ONE_LINE.concat(MULTI_LINE).find(s => widest * s <= TITLE_WIDTH)
      if (size && size >= MULTI_LINE[1]) {
        return { lines, size, clamp: 1, balance: false }
      }
    }
  }
  if (single) {
    return { lines: [text], size: single, clamp: 1, balance: false }
  }
  // Wrapped titles: balanced lines when the estimate fits with room to spare,
  // otherwise a plain three-line clamp (satori's balance and clamp don't mix).
  for (const clamp of [2, 3]) {
    const size = MULTI_LINE.find(s => em * s * 1.15 <= TITLE_WIDTH * clamp)
    if (size) {
      return { lines: [text], size, clamp, balance: true }
    }
  }
  return { lines: [text], size: MULTI_LINE.at(-1)!, clamp: 3, balance: false }
}
const title = layoutTitle(props.title.trim() || props.siteTitle.trim())
const titleLineHeight = title.size >= 80 ? 1.1 : 1.2

// Text over artwork gets a soft dark halo so it stays razor-sharp on any cover.
const halo = cover ? '0 2px 18px rgba(0, 0, 0, 0.45)' : 'none'

// ---- coverless motif: a lens focusing ring, drawn in hairlines ----
const C = 330
function polar(radius: number, degrees: number): string {
  const angle = (degrees - 90) * Math.PI / 180
  return `${(C + radius * Math.cos(angle)).toFixed(2)} ${(C + radius * Math.sin(angle)).toFixed(2)}`
}
/** 120 graduations; every tenth runs longer, like the scale of a lens barrel. */
const scale = Array.from({ length: 120 }, (_, index) => {
  const inner = index % 10 === 0 ? 156 : index % 5 === 0 ? 164 : 168
  return `M${polar(inner, index * 3)} L${polar(176, index * 3)}`
}).join(' ')
const accentArc = `M${polar(236, 342)} A236 236 0 0 1 ${polar(236, 358)}`
/** The index line a lens is focused against, at the top of the scale. */
const indexMark = `M${polar(184, 0)} L${polar(204, 0)}`
</script>

<template>
  <div
    :style="{
      width: '100%',
      height: '100%',
      display: 'flex',
      position: 'relative',
      overflow: 'hidden',
      backgroundColor: OBSIDIAN,
      backgroundImage: cover
        ? 'none'
        : `radial-gradient(circle at 84% 22%, ${tint(0.17)} 0%, ${tint(0.05)} 34%, ${tint(0)} 62%), linear-gradient(160deg, #161513 0%, #111110 55%, #0d0d0c 100%)`,
      color: IVORY,
      fontFamily: 'Figtree',
    }"
  >
    <!-- ===== cover: full-bleed artwork + directional scrim ===== -->
    <div v-if="cover" :style="{ display: 'flex', position: 'absolute', left: '0px', top: '0px', width: '1200px', height: '630px' }">
      <img
        :src="cover.src"
        width="1200"
        height="630"
        :style="{ width: '1200px', height: '630px', objectFit: 'cover', objectPosition: cover.position }"
      >
    </div>
    <div
      v-if="cover"
      :style="{
        position: 'absolute',
        left: '0px',
        top: '0px',
        width: '1200px',
        height: '630px',
        backgroundImage: 'linear-gradient(90deg, rgba(17, 17, 16, 0.94) 0%, rgba(17, 17, 16, 0.88) 32%, rgba(17, 17, 16, 0.64) 50%, rgba(17, 17, 16, 0.22) 70%, rgba(17, 17, 16, 0) 88%)',
      }"
    />
    <div
      v-if="cover"
      :style="{
        position: 'absolute',
        left: '0px',
        top: '0px',
        width: '1200px',
        height: '630px',
        backgroundImage: 'linear-gradient(180deg, rgba(17, 17, 16, 0.42) 0%, rgba(17, 17, 16, 0) 26%, rgba(17, 17, 16, 0) 62%, rgba(17, 17, 16, 0.5) 100%)',
      }"
    />

    <!-- ===== coverless: lens focusing ring watermark ===== -->
    <svg
      v-if="!cover"
      width="660"
      height="660"
      viewBox="0 0 660 660"
      :style="{ position: 'absolute', left: '760px', top: '-14px' }"
    >
      <line x1="330" y1="230" x2="330" y2="280" stroke="#f5f3ee" stroke-opacity="0.1" stroke-width="1" />
      <line x1="330" y1="380" x2="330" y2="430" stroke="#f5f3ee" stroke-opacity="0.1" stroke-width="1" />
      <line x1="230" y1="330" x2="280" y2="330" stroke="#f5f3ee" stroke-opacity="0.1" stroke-width="1" />
      <line x1="380" y1="330" x2="430" y2="330" stroke="#f5f3ee" stroke-opacity="0.1" stroke-width="1" />
      <circle cx="330" cy="330" r="300" fill="none" stroke="#f5f3ee" stroke-opacity="0.11" stroke-width="1.6" />
      <circle cx="330" cy="330" r="236" fill="none" stroke="#f5f3ee" stroke-opacity="0.07" stroke-width="1" />
      <path :d="accentArc" fill="none" :stroke="ACCENT" stroke-opacity="0.6" stroke-width="2" stroke-linecap="round" />
      <path :d="scale" fill="none" stroke="#f5f3ee" stroke-opacity="0.13" stroke-width="1.2" />
      <path :d="indexMark" fill="none" :stroke="ACCENT" stroke-opacity="0.75" stroke-width="2" stroke-linecap="round" />
      <circle cx="330" cy="330" r="112" fill="none" stroke="#f5f3ee" stroke-opacity="0.1" stroke-width="1.2" stroke-dasharray="2 6" />
      <circle cx="330" cy="330" r="38" fill="#f5f3ee" fill-opacity="0.045" />
      <circle cx="330" cy="330" r="5" :fill="ACCENT" fill-opacity="0.85" />
    </svg>
    <!-- inner hairline frame -->
    <div
      v-if="!cover"
      :style="{
        position: 'absolute',
        left: '20px',
        top: '20px',
        width: '1160px',
        height: '590px',
        borderRadius: '18px',
        border: '1px solid rgba(245, 243, 238, 0.09)',
      }"
    />

    <!-- ===== content ===== -->
    <div
      :style="{
        display: 'flex',
        flexDirection: 'column',
        position: 'absolute',
        left: '0px',
        top: '0px',
        boxSizing: 'border-box',
        width: '1200px',
        height: '630px',
        paddingTop: '54px',
        paddingRight: '64px',
        paddingBottom: cover ? '44px' : '50px',
        paddingLeft: '72px',
      }"
    >
      <!-- masthead: mark, name, tagline -->
      <div :style="{ display: 'flex', alignItems: 'center', minHeight: '50px' }">
        <img v-if="logo" :src="logo" width="50" height="50" :style="{ width: '50px', height: '50px', objectFit: 'contain', marginRight: '16px' }">
        <div
          v-else-if="INITIAL"
          :style="{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '48px',
            height: '48px',
            marginRight: '16px',
            borderRadius: '24px',
            border: '1.5px solid rgba(245, 243, 238, 0.32)',
            backgroundColor: cover ? 'rgba(17, 17, 16, 0.4)' : 'rgba(245, 243, 238, 0.04)',
            fontSize: '21px',
            fontWeight: 700,
            color: IVORY,
          }"
        >
          {{ INITIAL }}
        </div>
        <div :style="{ display: 'flex', flexDirection: 'column' }">
          <div :style="{ display: 'flex', alignItems: 'center' }">
            <div :style="{ fontSize: '25px', fontWeight: 700, color: IVORY, lineHeight: 1.1, textShadow: halo }">
              {{ siteTitle }}
            </div>
            <div
              v-if="BRAND"
              :style="{ marginLeft: '12px', fontSize: '15px', fontWeight: 600, letterSpacing: '0.26em', textTransform: 'uppercase', color: cover ? 'rgba(245, 243, 238, 0.62)' : FAINT, lineHeight: 1.1 }"
            >
              {{ BRAND }}
            </div>
          </div>
          <div
            v-if="TAGLINE"
            :style="{ display: 'block', maxWidth: '640px', marginTop: '6px', fontSize: '16px', color: cover ? 'rgba(245, 243, 238, 0.62)' : FAINT, letterSpacing: '0.04em', lineHeight: 1.25, textShadow: halo, lineClamp: 1 }"
          >
            {{ TAGLINE }}
          </div>
        </div>
      </div>

      <!-- headline block -->
      <div :style="{ display: 'flex', flexDirection: 'column', flexGrow: 1, justifyContent: 'center' }">
        <div
          v-if="date || tags.length || label"
          :style="{ display: 'flex', alignItems: 'center', marginBottom: title.size >= 88 ? '18px' : '24px' }"
        >
          <div v-if="date" :style="{ fontSize: '20px', fontWeight: 600, color: ACCENT, letterSpacing: '0.03em', marginRight: tags.length ? '18px' : '0px', textShadow: halo }">
            {{ date }}
          </div>
          <div
            v-for="tag in tags"
            :key="tag"
            :style="{
              display: 'flex',
              alignItems: 'center',
              height: '32px',
              paddingLeft: '13px',
              paddingRight: '13px',
              marginRight: '8px',
              borderRadius: '16px',
              border: cover ? '1px solid rgba(245, 243, 238, 0.2)' : '1px solid rgba(245, 243, 238, 0.13)',
              backgroundColor: cover ? 'rgba(17, 17, 16, 0.38)' : 'rgba(245, 243, 238, 0.05)',
              fontSize: '16px',
              fontWeight: 500,
              color: cover ? 'rgba(245, 243, 238, 0.88)' : '#c4c1ba',
            }"
          >
            {{ tag }}
          </div>
          <div v-if="label" :style="{ fontSize: '17px', fontWeight: 600, color: ACCENT, letterSpacing: WIDE_RE.test(label) ? '0.12em' : '0.24em', textTransform: 'uppercase', textShadow: halo }">
            {{ label }}
          </div>
        </div>

        <div :style="{ display: 'flex', flexDirection: 'column', maxWidth: `${TITLE_WIDTH + 24}px` }">
          <div
            v-for="(line, index) in title.lines"
            :key="index"
            :style="{
              display: 'block',
              fontSize: `${title.size}px`,
              fontWeight: 700,
              lineHeight: titleLineHeight,
              letterSpacing: '-0.015em',
              color: IVORY,
              textShadow: halo,
              ...(title.clamp === 1
                ? { whiteSpace: 'nowrap' }
                : title.balance
                  ? { textWrap: 'balance', maxHeight: `${Math.ceil(title.size * titleLineHeight * title.clamp)}px`, overflow: 'hidden' }
                  : { lineClamp: title.clamp }),
            }"
          >
            {{ line }}
          </div>
        </div>

        <div
          v-if="description"
          :style="{
            display: 'block',
            marginTop: '22px',
            maxWidth: cover ? '580px' : '820px',
            fontSize: cover ? '23px' : '25px',
            lineHeight: 1.6,
            color: cover ? 'rgba(245, 243, 238, 0.76)' : MUTED,
            textShadow: halo,
            lineClamp: 2,
          }"
        >
          {{ description }}
        </div>
      </div>

      <!-- footer, right-aligned: X covers the bottom-left corner -->
      <div :style="{ display: 'flex', justifyContent: 'flex-end' }">
        <div
          :style="{
            display: 'flex',
            alignItems: 'center',
            height: cover ? '46px' : '30px',
            paddingLeft: cover ? '20px' : '0px',
            paddingRight: cover ? '20px' : '0px',
            borderRadius: '23px',
            backgroundColor: cover ? 'rgba(17, 17, 16, 0.58)' : 'rgba(0, 0, 0, 0)',
            border: cover ? '1px solid rgba(245, 243, 238, 0.16)' : '0px solid rgba(0, 0, 0, 0)',
          }"
        >
          <div v-if="AUTHOR" :style="{ fontSize: '19px', fontWeight: 700, color: IVORY }">
            {{ AUTHOR }}
          </div>
          <div v-if="AUTHOR" :style="{ width: '4px', height: '4px', borderRadius: '2px', backgroundColor: ACCENT, marginLeft: '12px', marginRight: '12px' }" />
          <div :style="{ fontSize: '19px', fontWeight: 500, color: cover ? 'rgba(245, 243, 238, 0.78)' : MUTED, letterSpacing: '0.01em' }">
            {{ DOMAIN }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
