import type { LocaleConfig } from 'kawapress'
import { resolveLocaleIndex } from 'kawapress'

export interface CodeBlockCopyLabels {
  copy: string
  copied: string
}

export interface CodeBlockFoldLabels {
  expand: string
  collapse: string
}

export interface CodeBlockLabels {
  copy: CodeBlockCopyLabels
  fold: CodeBlockFoldLabels
}

export interface CodeBlockLabelOptions {
  /** Override copy feedback for every locale. */
  copyLabels?: Partial<CodeBlockCopyLabels>
  /** Override copy feedback for one KawaPress locale key. */
  localeCopyLabels?: Record<string, Partial<CodeBlockCopyLabels>>
  /** Override the fold button texts for every locale. */
  foldLabels?: Partial<CodeBlockFoldLabels>
  /** Override the fold button texts for one KawaPress locale key. */
  localeFoldLabels?: Record<string, Partial<CodeBlockFoldLabels>>
}

export const ENGLISH_LABELS: CodeBlockLabels = {
  copy: { copy: 'Copy code', copied: 'Copied' },
  fold: { expand: 'Expand', collapse: 'Collapse' },
}

const CHINESE_LABELS: CodeBlockLabels = {
  copy: { copy: '复制代码', copied: '已复制' },
  fold: { expand: '展开', collapse: '收起' },
}

const DEFAULT_LANGUAGE_LABELS: Record<string, string> = {
  bash: 'Bash',
  css: 'CSS',
  diff: 'Diff',
  html: 'HTML',
  javascript: 'JavaScript',
  js: 'JavaScript',
  json: 'JSON',
  jsx: 'JSX',
  markdown: 'Markdown',
  md: 'Markdown',
  plaintext: 'Text',
  shell: 'Shell',
  sh: 'Shell',
  text: 'Text',
  ts: 'TypeScript',
  tsx: 'TSX',
  typescript: 'TypeScript',
  txt: 'Text',
  vue: 'Vue',
  yaml: 'YAML',
  yml: 'YAML',
}

/** Picks the built-in labels from the page locale's `lang`, then applies overrides. */
export function resolveLabels(
  path: string,
  locales: Record<string, LocaleConfig>,
  options: CodeBlockLabelOptions,
): CodeBlockLabels {
  const localeIndex = resolveLocaleIndex(path, Object.keys(locales))
  const language = locales[localeIndex]?.lang
  const builtIn = language?.toLowerCase().startsWith('zh')
    ? CHINESE_LABELS
    : ENGLISH_LABELS

  return {
    copy: {
      ...builtIn.copy,
      ...options.copyLabels,
      ...options.localeCopyLabels?.[localeIndex],
    },
    fold: {
      ...builtIn.fold,
      ...options.foldLabels,
      ...options.localeFoldLabels?.[localeIndex],
    },
  }
}

export function createLanguageLabels(
  overrides: Record<string, string> | undefined,
): Map<string, string> {
  return new Map([
    ...Object.entries(DEFAULT_LANGUAGE_LABELS),
    ...Object.entries(overrides ?? {}).map(([language, label]) => (
      [language.toLowerCase(), label] as const
    )),
  ])
}
