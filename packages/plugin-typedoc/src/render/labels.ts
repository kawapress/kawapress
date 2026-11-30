/** Fixed texts of the generated pages. The JSDoc content itself has one language and is shared by every locale. */
export interface ApiLabels {
  /** Title of the overview page and the accessible name of signature blocks. */
  api: string
  /** Heading of the usage section of a function. */
  usage: string
  /** `{n}` is the position of an overload that has no title. */
  form: string
  /** Lead-ins inside a usage. */
  parameters: string
  returns: string
  /** Headings of the field list of interfaces and types, and of classes and enums. */
  fields: string
  members: string
  notes: string
  see: string
  /** Label of the folded declaration. */
  fullSignature: string
  optional: string
  required: string
  defaultValue: string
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
  usage: 'Usage',
  form: 'Form {n}',
  parameters: 'Parameters',
  returns: 'Returns',
  fields: 'Fields',
  members: 'Members',
  notes: 'Notes',
  see: 'See also',
  fullSignature: 'Full type signature',
  optional: 'optional',
  required: 'required',
  defaultValue: 'default',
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
  usage: '用法',
  form: '写法 {n}',
  parameters: '参数',
  returns: '返回值',
  fields: '字段',
  members: '成员',
  notes: '注意',
  see: '另见',
  fullSignature: '完整类型签名',
  optional: '可选',
  required: '必填',
  defaultValue: '默认值',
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
