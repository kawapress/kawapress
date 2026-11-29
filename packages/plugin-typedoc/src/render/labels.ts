/** Fixed texts of the generated pages. The JSDoc content itself has one language and is shared by every locale. */
export interface ApiLabels {
  /** Title of the overview page and the accessible name of signature blocks. */
  api: string
  parameters: string
  returns: string
  members: string
  examples: string
  related: string
  see: string
  name: string
  type: string
  description: string
  optional: string
  yes: string
  deprecated: string
  /** `{version}` is replaced. */
  since: string
  viewDetails: string
  changes: string
  /** Shown on the changes page when no snapshot pair exists yet. */
  noChanges: string
  added: string
  changed: string
  deprecatedChange: string
  removed: string
  /** Names of the groups by kind that hold symbols without `@category`. */
  kinds: Record<string, string>
  /** `{version}` and `{previous}` are replaced. */
  versionFrom: string
  firstRelease: string
}

export const ENGLISH_API_LABELS: ApiLabels = {
  api: 'API',
  parameters: 'Parameters',
  returns: 'Returns',
  members: 'Members',
  examples: 'Examples',
  related: 'Related types',
  see: 'See also',
  name: 'Name',
  type: 'Type',
  description: 'Description',
  optional: 'Optional',
  yes: 'Yes',
  deprecated: 'Deprecated',
  since: 'Since {version}',
  viewDetails: 'Details',
  changes: 'API changes',
  noChanges: 'No API changes have been recorded yet. They appear here once the package has more than one released version.',
  added: 'Added',
  changed: 'Changed',
  deprecatedChange: 'Deprecated',
  removed: 'Removed',
  kinds: {
    Functions: 'Functions',
    Types: 'Types',
    Classes: 'Classes',
    Variables: 'Variables',
    Namespaces: 'Namespaces',
  },
  versionFrom: '{version} (from {previous})',
  firstRelease: '{version}',
}

export const CHINESE_API_LABELS: ApiLabels = {
  api: 'API',
  parameters: '参数',
  returns: '返回值',
  members: '成员',
  examples: '示例',
  related: '相关类型',
  see: '另见',
  name: '名称',
  type: '类型',
  description: '说明',
  optional: '可选',
  yes: '是',
  deprecated: '已弃用',
  since: '自 {version}',
  viewDetails: '详情',
  changes: 'API 变更',
  noChanges: '还没有记录到 API 变更。包发布多个版本之后，变更会列在这里。',
  added: '新增',
  changed: '改动',
  deprecatedChange: '弃用',
  removed: '删除',
  kinds: {
    Functions: '函数',
    Types: '类型',
    Classes: '类',
    Variables: '变量',
    Namespaces: '命名空间',
  },
  versionFrom: '{version}（相对 {previous}）',
  firstRelease: '{version}',
}

/** Chinese for a `zh` language, English for every other. */
export function labelsForLanguage(language: string | undefined): ApiLabels {
  return language?.toLowerCase().startsWith('zh') ? CHINESE_API_LABELS : ENGLISH_API_LABELS
}

export function fillLabel(template: string, values: Record<string, string>): string {
  return template.replaceAll(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}
