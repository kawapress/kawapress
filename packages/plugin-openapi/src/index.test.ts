import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listSitePages, setupGeneratorPlugins } from 'kawapress/generator'
import { createMarkdownExit } from 'markdown-exit'
import { describe, expect, it, vi } from 'vitest'
import { validate } from './components/validate'
import { buildCardData, buildEndpointData, buildJourneyData, buildMapData, buildRefData, buildRequestData, buildResponsesData, buildSamplesData, createSchemaTable } from './data/components'
import { buildPayload } from './data/payload'
import { openapiPlugin } from './index'
import { resolveOpenApiOptions } from './options'
import { parseDocument } from './read/document'
import { readOpenApi } from './read/model'
import { labelsForLanguage } from './render/labels'
import { createOpenApiLinks } from './render/routes'
import { OpenApiService } from './service'
import { diffSnapshots, inferSince } from './snapshot/history'
import { createSnapshot } from './snapshot/snapshot'
import { COMPONENT_MODULE, installOpenApiTags } from './tag'

const FIXTURES = fileURLToPath(new URL('../fixtures/', import.meta.url))
const LOCALES = {
  root: { label: '简体中文', lang: 'zh-CN' },
  en: { label: 'English', lang: 'en' },
}

async function setup(options: Partial<Parameters<typeof openapiPlugin>[0]> = {}) {
  const plugin = openapiPlugin({
    spec: './coffee.yaml',
    workflows: './order-flow.arazzo.yaml',
    snapshotDir: './snapshots',
    ...options,
  })
  const host = await setupGeneratorPlugins({ locales: LOCALES, plugins: [plugin] }, { root: FIXTURES })
  return { plugin, host }
}

async function sourceOf(host: Awaited<ReturnType<typeof setup>>['host'], routePath: string) {
  const pages = await listSitePages(host.site)
  const page = pages.find(item => item.routePath === routePath)
  return page ? page.readSource() : undefined
}

async function loaded(options: Partial<Parameters<typeof openapiPlugin>[0]> = {}) {
  const resolved = resolveOpenApiOptions({ spec: './coffee.yaml', workflows: './order-flow.arazzo.yaml', snapshotDir: './snapshots', ...options }, FIXTURES)
  const service = new OpenApiService(() => resolved)
  return { api: await service.get(), resolved }
}

async function dataContext(lang = 'en') {
  const { api, resolved } = await loaded()
  const links = createOpenApiLinks(api.model, '', resolved.route)
  return {
    api,
    schemas: createSchemaTable(api),
    labels: labelsForLanguage(lang),
    links,
    pageLinks: links,
    highlight: async (code: string) => `<pre>${code}</pre>`,
    options: resolved,
  }
}

describe('reading the spec', () => {
  it('groups operations by tag, derives actions and keeps webhooks apart', async () => {
    const { api } = await loaded()
    const { model } = api
    expect(model.resources.map(resource => resource.slug)).toEqual(['menu', 'orders', 'payments', 'stores', 'webhooks'])
    const actions = Object.fromEntries(model.operations.map(operation => [operation.id, operation.action]))
    expect(actions).toMatchObject({ listOrders: 'list', createOrder: 'create', getOrder: 'read', updateOrder: 'update', cancelOrder: 'other' })
    const webhook = model.operations.find(operation => operation.id === 'orderPaid')!
    expect(webhook).toMatchObject({ webhook: true, resource: 'Webhooks', path: 'order.paid' })
    expect(model.operations.find(operation => operation.id === 'listStores')!.security).toEqual([])
    expect(model.operations.find(operation => operation.id === 'getOrder')!.security).toEqual(['bearerAuth'])
  })

  it('resolves shared parameters and responses, and keeps named models as references', async () => {
    const { api } = await loaded()
    const getOrder = api.model.operations.find(operation => operation.id === 'getOrder')!
    expect(getOrder.parameters).toMatchObject([{ name: 'orderId', in: 'path', required: true }])
    expect(getOrder.responses.map(response => response.status)).toEqual(['200', '404'])
    expect(getOrder.responses[0].body?.schema).toMatchObject({ kind: 'ref', ref: 'Order' })
    const nextCursor = api.model.operations[0].responses[0].body!.schema.properties!.find(property => property.name === 'next_cursor')!
    expect(nextCursor.schema).toMatchObject({ kind: 'string', nullable: true })
  })

  it('generates an example from the schema when the document has none', async () => {
    const { api } = await loaded()
    const getPayment = api.model.operations.find(operation => operation.id === 'getPayment')!
    expect(getPayment.responses[0].body).toMatchObject({ exampleGenerated: true, example: { id: 'pay_3qx9', status: 'succeeded' } })
  })

  it('rejects Swagger 2.0 and references to other files', () => {
    expect(() => readOpenApi({ swagger: '2.0' }, 'old.yaml')).toThrow(/only OpenAPI 3.0 and 3.1/)
    const document = parseDocument(`openapi: 3.1.0
info: { title: T, version: '1' }
paths:
  /a:
    get:
      responses:
        '200':
          $ref: './responses.yaml#/Ok'
`, 'a.yaml')
    expect(() => readOpenApi(document, 'a.yaml')).toThrow(/bundle the spec first/)
  })

  it('reads Arazzo steps and checks that outputs come from earlier steps', async () => {
    const { api } = await loaded()
    const [workflow] = api.model.workflows
    expect(workflow).toMatchObject({ id: 'orderAndPay', slug: 'order-and-pay' })
    expect(workflow.steps.map(step => step.operation)).toEqual(['listMenuItems', 'createOrder', 'createPayment', 'orderPaid'])
    expect(workflow.steps[0].outputs).toEqual([{ name: 'itemId', expression: '$response.body#/data/0/id', pointer: '/data/0/id' }])
  })
})

describe('pages', () => {
  it('adds the map, resource, operation, model, journey and changes pages of every locale', async () => {
    const { host } = await setup()
    const routes = (await listSitePages(host.site)).filter(page => page.origin === 'plugin').map(page => page.routePath)
    for (const route of ['/openapi', '/openapi/orders', '/openapi/journeys', '/openapi/models', '/openapi/orders/create-order', '/openapi/webhooks/order-paid', '/openapi/models/Order', '/openapi/journeys/order-and-pay', '/openapi/changes', '/en/openapi/orders/create-order']) {
      expect(routes).toContain(route)
    }
  })

  it('writes the operation page as headings plus components', async () => {
    const { host } = await setup()
    const zh = await sourceOf(host, '/openapi/orders/create-order')
    expect(zh).toContain('# Create an order')
    expect(zh).toContain('<KawaOpenApi kind="endpoint" op="createOrder" />')
    expect(zh).toContain('## 请求体')
    expect(zh).toContain('## 响应')
    expect(zh).toContain('## 代码示例')
    const webhook = await sourceOf(host, '/en/openapi/webhooks/order-paid')
    expect(webhook).toContain('## You receive')
    expect(webhook).not.toContain('kind="samples"')
  })

  it('lists models with the operations that use them, and the changes between snapshots', async () => {
    const { host } = await setup()
    const model = await sourceOf(host, '/en/openapi/models/Money')
    expect(model).toContain('<OpenApiSchema name="Money" />')
    const order = await sourceOf(host, '/en/openapi/models/Order')
    expect(order).toContain('[Create an order](/en/openapi/orders/create-order)')
    const changes = await sourceOf(host, '/en/openapi/changes')
    expect(changes).toContain('## 2.3.0')
    expect(changes).toContain('### Breaking')
    expect(changes).toMatch(/\[`POST \/orders`\]\(\/en\/openapi\/orders\/create-order\) Responses 201 · `total` — Type changed: `integer \(required\)` → `Money \(required\)`/)
    expect(changes).toMatch(/`GET \/stores\/\{storeId\}\/queue`.* — New operation/)
    expect(changes).toMatch(/Request body · `pickup_time` — Deprecated/)
  })

  it('has no changes page without two snapshots', async () => {
    const { host } = await setup({ snapshotDir: './missing' })
    const routes = (await listSitePages(host.site)).map(page => page.routePath)
    expect(routes).not.toContain('/openapi/changes')
  })
})

describe('per-locale specs', () => {
  const PER_LOCALE = {
    spec: { root: './coffee.zh.yaml', en: './coffee.yaml' },
    workflows: { root: './order-flow.zh.arazzo.yaml', en: './order-flow.arazzo.yaml' },
  }

  it('renders each locale from its own spec, under the same routes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup(PER_LOCALE)
    const zh = await sourceOf(host, '/openapi/orders/create-order')
    expect(zh).toContain('# 创建订单')
    const en = await sourceOf(host, '/en/openapi/orders/create-order')
    expect(en).toContain('# Create an order')
    expect(await sourceOf(host, '/openapi/journeys/order-and-pay')).toContain('# 下单并支付')
    expect(await sourceOf(host, '/openapi/journeys')).toContain('# 旅程')
    expect(await sourceOf(host, '/en/openapi/models')).toContain('# Models')
    expect(warn.mock.calls.map(call => String(call[0])).filter(message => message.includes('differs in shape'))).toHaveLength(0)
    warn.mockRestore()
  })

  it('gives every locale data from its own spec', async () => {
    const resolved = resolveOpenApiOptions({ ...PER_LOCALE, snapshotDir: './snapshots' }, FIXTURES, ['root', 'en'])
    const service = new OpenApiService(() => resolved)
    expect((await service.get('root')).model.info.title).toBe('Kawa 咖啡 API')
    expect((await service.get('en')).model.info.title).toBe('Kawa Coffee API')
    expect((await service.get('fr')).model.info.title).toBe('Kawa 咖啡 API')
  })

  it('keeps locales apart that share a spec but not their workflows', async () => {
    const resolved = resolveOpenApiOptions({ spec: './coffee.yaml', workflows: { root: './order-flow.zh.arazzo.yaml', en: './order-flow.arazzo.yaml' } }, FIXTURES, ['root', 'en'])
    const service = new OpenApiService(() => resolved)
    const root = await service.get('root')
    const en = await service.get('en')
    expect(root.model.workflows[0]!.summary).not.toBe(en.model.workflows[0]!.summary)
    expect(await service.get('root')).toBe(root)
    expect(service.peek('root')).toBe(root)
    expect(service.peek('en')).toBe(en)
  })

  it('warns when a locale\'s spec is not a translation of the root one', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'kawa-openapi-'))
    const drifted = join(dir, 'coffee.yaml')
    await writeFile(drifted, (await readFile(join(FIXTURES, 'coffee.yaml'), 'utf8')).replace('  /stores:\n', '  /shops:\n'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup({ spec: { root: './coffee.yaml', en: drifted }, workflows: [] })
    await listSitePages(host.site)
    const messages = warn.mock.calls.map(call => String(call[0])).filter(message => message.includes('differs in shape'))
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('"en"')
    warn.mockRestore()
  })

  it('needs a root spec and known locale keys', () => {
    expect(() => resolveOpenApiOptions({ spec: { en: './coffee.yaml' } }, FIXTURES, ['root', 'en'])).toThrow('"root" entry')
    expect(() => resolveOpenApiOptions({ spec: { root: './coffee.yaml', fr: './coffee.yaml' } }, FIXTURES, ['root', 'en'])).toThrow('entries for fr')
  })
})

describe('component data', () => {
  it('annotates each payload line with its type, constraints and since', async () => {
    const context = await dataContext('zh-CN')
    const operation = context.api.model.operations.find(item => item.id === 'createOrder')!
    const request = (await buildRequestData(operation, context))!
    const lines = request.body.payload.lines
    const quantity = lines.find(line => line.key === 'quantity')!
    expect(quantity).toMatchObject({ value: '2', tone: 'number', hint: 'integer · 1–10', required: true })
    expect(request.body.payload.docs[quantity.doc!]).toMatchObject({ path: 'items[].quantity', defaultValue: '1' })
    expect(lines.find(line => line.key === 'pickup_at')).toMatchObject({ since: '2.3.0' })
    expect(lines.find(line => line.key === 'items')!.hint).toBe('LineItem[] · 1–20 项')
    expect(request.body.fields.find(row => row.path === 'pickup_time')).toMatchObject({ deprecated: true })
    expect(request.body.typescriptHtml).toContain('interface CreateOrderRequest')
    expect(request.body.typescriptHtml).toContain('@deprecated')
  })

  it('folds array items after the first one', async () => {
    const context = await dataContext()
    const payload = buildPayload({ data: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }, undefined, { schemas: context.schemas, direction: 'response', labels: context.labels, modelHref: () => undefined })
    expect(payload.lines.map(line => line.value)).toEqual(['{', '[', '{', '"a"', '}', '… 2 more', ']', '}'])
  })

  it('opens the first success response and marks the changed field', async () => {
    const context = await dataContext()
    const operation = context.api.model.operations.find(item => item.id === 'createOrder')!
    const responses = await buildResponsesData(operation, context)
    expect(responses.responses.map(response => response.status)).toEqual(['201', '400', '409'])
    expect(responses.initial).toBe(0)
    expect(responses.responses[2].body?.contentType).toBe('application/problem+json')
  })

  it('builds curl, fetch and Python samples with the auth header and example body', async () => {
    const context = await dataContext()
    const operation = context.api.model.operations.find(item => item.id === 'getOrder')!
    const { samples } = await buildSamplesData(operation, context)
    expect(samples.map(sample => sample.label)).toEqual(['curl', 'JavaScript', 'Python'])
    expect(samples[0].code).toBe('curl "https://api.kawa-coffee.example/v2/orders/ord_8f2k1" \\\n  -H "Authorization: Bearer $TOKEN"')
    expect(samples[1].code).toMatch(/'Authorization': `Bearer \$\{TOKEN\}`/)
    expect(samples[2].code).toContain('headers={"Authorization": f"Bearer {os.environ["TOKEN"]}"}')
  })

  it('gives the try-it panel a rule that catches a wrong request', async () => {
    const context = await dataContext()
    const operation = context.api.model.operations.find(item => item.id === 'createOrder')!
    const endpoint = buildEndpointData(operation, context)
    const rule = endpoint.tryIt!.rule as Parameters<typeof validate>[1]
    expect(validate(endpoint.tryIt!.request.body, rule, endpoint.tryIt!.messages)).toEqual([])
    expect(validate({ items: [{ menu_item_id: 'x', quantity: 11, options: { milk: 'soy' } }] }, rule, endpoint.tryIt!.messages)).toEqual([
      'store_id: is required',
      'items[0].quantity: should be ≤ 10',
      'items[0].options.milk: should be one of whole | skim | oat',
    ])
    expect(endpoint.tryIt!.response).toMatchObject({ status: '201', body: { id: 'ord_8f2k1' } })
  })

  it('traces values between journey steps', async () => {
    const context = await dataContext()
    const journey = buildJourneyData(context.api.model.workflows[0], context)
    const [pick, order, pay, paid] = journey.steps
    expect(pick.parameters).toEqual([{ name: 'category', in: 'query', value: 'coffee' }])
    const itemMark = pick.response!.lines.find(line => line.value === '"mi_oat_latte"')!.mark
    expect(itemMark).toBe(0)
    expect(order.request!.lines.find(line => line.key === 'menu_item_id')).toMatchObject({ value: '"mi_oat_latte"', mark: 0 })
    expect(order.request!.lines.find(line => line.key === 'store_id')).toMatchObject({ value: '"$inputs.storeId"', mark: -1 })
    expect(order.flows.map(flow => flow.text)).toEqual(['← itemId from step 1', '← input storeId'])
    expect(pay.request!.lines.find(line => line.key === 'order_id')).toMatchObject({ value: '"ord_8f2k1"', mark: 1 })
    expect(paid.request!.lines.find(line => line.key === 'payment_id')).toMatchObject({ value: '"pay_3qx9"', mark: 2 })
    expect(paid).toMatchObject({ webhook: true, method: 'HOOK', status: '204' })
  })

  it('lays out the resource map by action', async () => {
    const context = await dataContext()
    const map = buildMapData(context)
    expect(map.columns.map(column => column.action)).toEqual(['list', 'create', 'read', 'update', 'delete', 'other'])
    const orders = map.rows.find(row => row.name === 'Orders')!
    expect(orders.cells.create).toMatchObject([{ method: 'POST', path: '/orders', href: '/openapi/orders/create-order' }])
    expect(orders.cells.delete).toEqual([])
    const stores = map.rows.find(row => row.name === 'Stores')!
    expect(stores.cells.other).toMatchObject([{ path: '/stores/{storeId}/queue', since: '2.3.0' }])
  })

  it('builds cards and inline references', async () => {
    const context = await dataContext()
    const operation = context.api.model.operations.find(item => item.id === 'createOrder')!
    const card = buildCardData(operation, context)
    expect(card.fields.map(field => field.name)).toEqual(['store_id', 'items'])
    expect(card.response).toMatchObject({ status: '201', type: 'Order', href: '/openapi/models/Order' })
    expect(buildRefData({ op: 'createOrder' }, context)).toMatchObject({ method: 'POST', label: '/orders', href: '/openapi/orders/create-order' })
    expect(buildRefData({ schema: 'Nope' }, context)).toBeUndefined()
  })
})

describe('snapshots', () => {
  it('records shapes, not prose, and finds breaking changes', async () => {
    const { api } = await loaded()
    const current = createSnapshot(api.model)
    expect(current).toEqual(JSON.parse(await readFile(`${FIXTURES}snapshots/2.3.0.json`, 'utf8')))
    const before = { version: '1.0.0', operations: { 'POST /orders': ['request body: X required', 'request note: string'] } }
    const after = { version: '1.1.0', operations: { 'POST /orders': ['request body: X required', 'request note: string required', 'request tip: integer'] } }
    expect(diffSnapshots(before, after)).toEqual([
      { kind: 'breaking', reason: 'became-required', operation: 'POST /orders', subject: 'request note', before: 'string', after: 'string (required)' },
      { kind: 'added', reason: 'added', operation: 'POST /orders', subject: 'request tip', after: 'integer' },
    ])
  })

  it('infers since from the first snapshot a thing appears in', () => {
    const since = inferSince([
      { version: '1.1.0', operations: { 'GET /a': ['response 200'], 'GET /b': ['response 200'] } },
      { version: '1.0.0', operations: { 'GET /a': ['response 200'] } },
    ])
    expect(since.operations.get('GET /b')).toBe('1.1.0')
    expect(since.operations.has('GET /a')).toBe(false)
  })
})

describe('tags', () => {
  it('rewrites tags and inline references into page components', () => {
    const markdown = createMarkdownExit({ html: true })
    const components: { name: string, from: string }[] = []
    installOpenApiTags(markdown, { prefixOf: () => '/en', onComponent: (_env, component) => components.push(component) })
    const html = markdown.render('Call :api{op=createOrder} first, not `:api{op=x}`.\n\n<OpenApiOperation op="createOrder" />\n', { path: '/en/guide', sourcePath: '/en/guide.md' })
    expect(html).toMatch(/Call <KawaOpenApi_\w+ \/> first, not <code>:api\{op=x\}<\/code>\./)
    expect(components).toHaveLength(2)
    expect(components[0].from.startsWith(`${COMPONENT_MODULE}?kind=ref&op=createOrder&prefix=%2Fen`)).toBe(true)
    expect(components[1].from).toContain('kind=card')
    expect(components.every(component => component.from.endsWith('end=component'))).toBe(true)
  })

  it('names the page when a tag misses its attribute', () => {
    const markdown = createMarkdownExit({ html: true })
    installOpenApiTags(markdown, { prefixOf: () => '', onComponent: () => {} })
    expect(() => markdown.render('<OpenApiSchema />\n', { path: '/a', sourcePath: '/a.md' })).toThrow('<OpenApiSchema> on /a.md needs `name`')
  })
})

describe('build report', () => {
  it('warns once about bodies without examples', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { host } = await setup()
    await listSitePages(host.site)
    const messages = warn.mock.calls.map(call => String(call[0]))
    expect(messages.filter(message => message.includes('without an example'))).toHaveLength(1)
    warn.mockRestore()
  })
})
