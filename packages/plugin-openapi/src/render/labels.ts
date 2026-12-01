import type { ChangeKind, ChangeReason } from '../snapshot/history'
import type { OpenApiAction, OpenApiParameter } from '../types'

/** Fixed texts of the pages and components, in the language of a locale. */
export interface OpenApiLabels {
  /** The interactive journey. `{n}`, `{total}`, `{names}`, `{steps}`, `{name}`, `{title}` are filled in by the page. */
  journey: {
    sendStep: string
    runAll: string
    reset: string
    progress: string
    allDone: string
    values: string
    input: string
    waiting: string
    fromResponse: string
    calls: string
    client: string
    server: string
    noCalls: string
    request: string
    response: string
    notSent: string
    sendThis: string
    sendAgain: string
    tryAhead: string
    receive: string
    show: string
    hide: string
    openEarly: string
    waitEarlier: string
    missing: string
    stepRef: string
    /** Joins names in a list. */
    separator: string
    invalid: string
    noExample: string
    inputsChanged: string
    missingValue: string
    noBody: string
    noResponse: string
    finished: string
    summary: string
    code: string
    copy: string
    copied: string
    copyFailed: string
    fromStep: string
    fromInput: string
    waitWebhook: string
    step: string
  }
  overview: string
  resources: string
  journeys: string
  models: string
  changes: string
  webhooks: string
  baseUrl: string
  counts: (operations: number, models: number, journeys: number) => string
  actions: Record<OpenApiAction, string>
  parameters: string
  parameterGroups: Record<OpenApiParameter['in'], string>
  requestBody: string
  responses: string
  samples: string
  required: string
  deprecated: string
  deprecatedOperation: string
  since: (version: string) => string
  auth: string
  noAuth: string
  copyCurl: string
  copied: string
  copyFailed: string
  tryIt: string
  send: string
  sending: string
  mock: string
  server: string
  token: string
  mockNote: string
  serverNote: (url: string) => string
  notSent: string
  invalidJson: string
  validationFailed: string
  views: { payload: string, table: string, typescript: string }
  generated: string
  moreItems: (count: number) => string
  columns: { field: string, type: string, constraints: string, description: string }
  defaultValue: string
  example: string
  noBody: string
  usedBy: string
  notUsed: string
  receive: string
  respond: string
  sendLabel: string
  getLabel: string
  fromStep: (step: number, output: string) => string
  fromInput: (name: string) => string
  inputs: string
  source: string
  steps: string
  viewOperation: string
  details: string
  changeKinds: Record<ChangeKind, string>
  changeReasons: Record<ChangeReason, string>
  noChanges: string
  compare: (previous: string) => string
  items: (count: number) => string
  chars: (count: number) => string
  /** Messages of the mock validation; `{n}` is replaced with the limit or type. */
  validation: ValidationMessages
}

export interface ValidationMessages {
  required: string
  type: string
  enum: string
  min: string
  max: string
  minLength: string
  maxLength: string
  minItems: string
  maxItems: string
  pattern: string
}

const zh: OpenApiLabels = {
  journey: {
    sendStep: '发送第 {n} 步',
    runAll: '一口气跑完',
    reset: '重来',
    progress: '已完成 {n} / {total}',
    allDone: '全部完成',
    values: '你手里的值',
    input: '输入',
    waiting: '等第 {n} 步返回',
    fromResponse: '第 {n} 步的响应 · {pointer}',
    calls: '调用记录',
    client: '你的服务',
    server: 'API',
    noCalls: '还没有发出请求',
    request: '请求',
    response: '响应',
    notSent: '还没发送',
    sendThis: '发送这一步',
    sendAgain: '再发一次',
    tryAhead: '跳过去试试',
    receive: '模拟收到',
    show: '看这一步的请求和响应',
    hide: '收起',
    openEarly: '提前展开',
    waitEarlier: '等前面的步骤完成，也可以',
    missing: '缺少 {names}，要等{steps}发送后才有。这就是这几步必须按顺序走的原因。',
    stepRef: '第 {n} 步',
    separator: '、',
    invalid: '请求没有通过 schema 校验：',
    noExample: '规格里没有写这个错误的示例。',
    inputsChanged: '输入改了。点「一口气跑完」用新输入重放。',
    missingValue: '还没有',
    noBody: '没有请求体',
    noResponse: '没有响应体',
    finished: '跑通了',
    summary: '{calls} 次调用，在步骤之间传递了 {values} 个值。',
    code: '整个流程的代码',
    copy: '复制代码',
    copied: '已复制',
    copyFailed: '复制失败',
    fromStep: '{name} 来自第 {n} 步',
    fromInput: '{name} 来自输入',
    waitWebhook: '等待 Webhook：{name}',
    step: '第 {n} 步：{title}',
  },
  overview: 'API 总览',
  resources: '资源',
  journeys: '旅程',
  models: '模型',
  changes: '版本变更',
  webhooks: 'Webhook',
  baseUrl: '基础地址',
  counts: (operations, models, journeys) => `${operations} 个接口 · ${models} 个模型 · ${journeys} 条旅程`,
  actions: { list: '列表', create: '创建', read: '读取', update: '更新', delete: '删除', other: '其他动作' },
  parameters: '参数',
  parameterGroups: { path: '路径参数', query: '查询参数', header: '请求头', cookie: 'Cookie' },
  requestBody: '请求体',
  responses: '响应',
  samples: '代码示例',
  required: '必填',
  deprecated: '已弃用',
  deprecatedOperation: '这个接口已弃用。',
  since: version => `${version} 起`,
  auth: '鉴权',
  noAuth: '不需要鉴权',
  copyCurl: '复制 curl',
  copied: '已复制',
  copyFailed: '复制失败',
  tryIt: '试一试',
  send: '发送',
  sending: '发送中…',
  mock: 'Mock',
  server: '服务器',
  token: '令牌',
  mockNote: '在浏览器里按 schema 校验请求并返回示例响应，不发送任何网络请求。',
  serverNote: url => `请求会发往 ${url}，令牌只保存在当前页面里。`,
  notSent: '尚未发送',
  invalidJson: '请求体不是合法的 JSON',
  validationFailed: '请求没有通过 schema 校验',
  views: { payload: '报文', table: '字段表', typescript: 'TypeScript' },
  generated: '示例由 schema 生成',
  moreItems: count => `… 还有 ${count} 项`,
  columns: { field: '字段', type: '类型', constraints: '约束', description: '说明' },
  defaultValue: '默认值',
  example: '示例',
  noBody: '没有响应体。',
  usedBy: '用到它的接口',
  notUsed: '没有接口直接用到它。',
  receive: '你会收到',
  respond: '你需要返回',
  sendLabel: '发送',
  getLabel: '得到',
  fromStep: (step, output) => `← 第 ${step} 步的 ${output}`,
  fromInput: name => `← 输入 ${name}`,
  inputs: '输入',
  source: '来源',
  steps: '步骤',
  viewOperation: '接口详情',
  details: '完整说明',
  changeKinds: { breaking: '破坏性', added: '新增', deprecated: '弃用', changed: '兼容改动' },
  changeReasons: {
    'operation-added': '新接口',
    'operation-removed': '删除了接口',
    'operation-deprecated': '接口弃用',
    'removed': '删除',
    'type-changed': '类型改变',
    'required-added': '新增必填项',
    'became-required': '变为必填',
    'added': '新增',
    'status-added': '新增响应状态',
    'status-removed': '删除了响应状态',
    'deprecated': '弃用',
    'became-optional': '变为可选',
    'undeprecated': '取消弃用',
  },
  noChanges: '没有接口变化。',
  compare: previous => `对比 ${previous}`,
  items: count => `${count} 项`,
  chars: count => `${count} 字符`,
  validation: {
    required: '缺少必填项',
    type: '应为 {n}',
    enum: '应为 {n} 之一',
    min: '应 ≥ {n}',
    max: '应 ≤ {n}',
    minLength: '至少 {n} 个字符',
    maxLength: '最多 {n} 个字符',
    minItems: '至少 {n} 项',
    maxItems: '最多 {n} 项',
    pattern: '应匹配 {n}',
  },
}

const en: OpenApiLabels = {
  journey: {
    sendStep: 'Send step {n}',
    runAll: 'Run all steps',
    reset: 'Start over',
    progress: '{n} of {total} done',
    allDone: 'All done',
    values: 'Values in hand',
    input: 'input',
    waiting: 'From step {n}',
    fromResponse: 'Step {n} response · {pointer}',
    calls: 'Calls',
    client: 'Your app',
    server: 'API',
    noCalls: 'No requests yet',
    request: 'Request',
    response: 'Response',
    notSent: 'not sent yet',
    sendThis: 'Send this step',
    sendAgain: 'Send again',
    tryAhead: 'Try it now',
    receive: 'Simulate delivery',
    show: 'Show request and response',
    hide: 'Hide',
    openEarly: 'open it now',
    waitEarlier: 'Waits for the earlier steps, or',
    missing: 'Missing {names}, which only exists after {steps}. That is why these steps run in this order.',
    stepRef: 'step {n}',
    separator: ', ',
    invalid: 'The request does not match the schema:',
    noExample: 'The spec has no example of this error.',
    inputsChanged: 'Inputs changed. Run all steps to replay with them.',
    missingValue: 'not yet',
    noBody: 'No request body',
    noResponse: 'No response body',
    finished: 'It works',
    summary: '{calls} calls, {values} values passed between steps.',
    code: 'The whole flow as code',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Copy failed',
    fromStep: '{name} from step {n}',
    fromInput: '{name} from the inputs',
    waitWebhook: 'Wait for the webhook: {name}',
    step: 'Step {n}: {title}',
  },
  overview: 'API overview',
  resources: 'Resources',
  journeys: 'Journeys',
  models: 'Models',
  changes: 'API changes',
  webhooks: 'Webhooks',
  baseUrl: 'Base URL',
  counts: (operations, models, journeys) => `${operations} ${plural(operations, 'operation')} · ${models} ${plural(models, 'model')} · ${journeys} ${plural(journeys, 'journey')}`,
  actions: { list: 'List', create: 'Create', read: 'Read', update: 'Update', delete: 'Delete', other: 'Other' },
  parameters: 'Parameters',
  parameterGroups: { path: 'Path', query: 'Query', header: 'Headers', cookie: 'Cookies' },
  requestBody: 'Request body',
  responses: 'Responses',
  samples: 'Code samples',
  required: 'required',
  deprecated: 'deprecated',
  deprecatedOperation: 'This operation is deprecated.',
  since: version => `Since ${version}`,
  auth: 'Auth',
  noAuth: 'No authentication',
  copyCurl: 'Copy curl',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  tryIt: 'Try it',
  send: 'Send',
  sending: 'Sending…',
  mock: 'Mock',
  server: 'Server',
  token: 'Token',
  mockNote: 'Checks the request against the schema in the browser and answers with the example response. Nothing is sent over the network.',
  serverNote: url => `Requests go to ${url}. The token stays in this page only.`,
  notSent: 'Not sent yet',
  invalidJson: 'The request body is not valid JSON',
  validationFailed: 'The request does not match the schema',
  views: { payload: 'Payload', table: 'Fields', typescript: 'TypeScript' },
  generated: 'Example generated from the schema',
  moreItems: count => `… ${count} more`,
  columns: { field: 'Field', type: 'Type', constraints: 'Constraints', description: 'Description' },
  defaultValue: 'Default',
  example: 'Example',
  noBody: 'No response body.',
  usedBy: 'Used by',
  notUsed: 'No operation uses it directly.',
  receive: 'You receive',
  respond: 'You respond',
  sendLabel: 'Send',
  getLabel: 'Get',
  fromStep: (step, output) => `← ${output} from step ${step}`,
  fromInput: name => `← input ${name}`,
  inputs: 'Inputs',
  source: 'Source',
  steps: 'Steps',
  viewOperation: 'Operation',
  details: 'Details',
  changeKinds: { breaking: 'Breaking', added: 'Added', deprecated: 'Deprecated', changed: 'Compatible changes' },
  changeReasons: {
    'operation-added': 'New operation',
    'operation-removed': 'Operation removed',
    'operation-deprecated': 'Operation deprecated',
    'removed': 'Removed',
    'type-changed': 'Type changed',
    'required-added': 'New required input',
    'became-required': 'Now required',
    'added': 'Added',
    'status-added': 'New response status',
    'status-removed': 'Response status removed',
    'deprecated': 'Deprecated',
    'became-optional': 'Now optional',
    'undeprecated': 'No longer deprecated',
  },
  noChanges: 'No operation changed.',
  compare: previous => `Compared with ${previous}`,
  items: count => `${count} ${plural(count, 'item')}`,
  chars: count => `${count} ${plural(count, 'char')}`,
  validation: {
    required: 'is required',
    type: 'should be {n}',
    enum: 'should be one of {n}',
    min: 'should be ≥ {n}',
    max: 'should be ≤ {n}',
    minLength: 'needs at least {n} characters',
    maxLength: 'allows at most {n} characters',
    minItems: 'needs at least {n} items',
    maxItems: 'allows at most {n} items',
    pattern: 'should match {n}',
  },
}

function plural(count: number, word: string): string {
  return count === 1 ? word : `${word}s`
}

/** Chinese for `zh*`, English otherwise. */
export function labelsForLanguage(lang: string | undefined): OpenApiLabels {
  return lang?.toLowerCase().startsWith('zh') ? zh : en
}
