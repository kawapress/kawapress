import type { SchemaTable } from '../read/example'
import type { OpenApiModel, OpenApiOperation, OpenApiParameter, OpenApiSampleLanguage } from '../types'
import { exampleOf } from '../read/example'

/** What a request needs, filled with example values. */
export interface RequestExample {
  method: string
  /** Base URL of the first server, without a trailing slash. */
  server: string
  path: string
  /** Path with the example values of the path parameters filled in. */
  resolvedPath: string
  pathParams: { name: string, value: string }[]
  query: { name: string, value: string }[]
  headers: { name: string, value: string }[]
  /** `Authorization: Bearer $TOKEN` and the like, kept apart so the try-it panel can use the token field. */
  auth?: { kind: 'bearer' | 'basic' | 'header' | 'query', name: string, placeholder: string }
  contentType?: string
  body?: unknown
}

export function requestExample(operation: OpenApiOperation, model: OpenApiModel, schemas: SchemaTable): RequestExample {
  const valueOf = (parameter: OpenApiParameter): string => {
    const value = parameter.example ?? exampleOf(parameter.schema, schemas, 'request', parameter.name)
    return typeof value === 'string' ? value : JSON.stringify(value)
  }
  const pathParams = operation.parameters.filter(parameter => parameter.in === 'path').map(parameter => ({ name: parameter.name, value: valueOf(parameter) }))
  let resolvedPath = operation.path
  for (const parameter of pathParams) {
    resolvedPath = resolvedPath.replaceAll(`{${parameter.name}}`, encodeURIComponent(parameter.value))
  }
  const query = operation.parameters
    .filter(parameter => parameter.in === 'query' && (parameter.required || parameter.example !== undefined))
    .map(parameter => ({ name: parameter.name, value: valueOf(parameter) }))
  const headers = operation.parameters
    .filter(parameter => parameter.in === 'header' && (parameter.required || parameter.example !== undefined))
    .map(parameter => ({ name: parameter.name, value: valueOf(parameter) }))

  const scheme = model.securitySchemes.find(item => operation.security.includes(item.name))
  let auth: RequestExample['auth']
  if (scheme?.type === 'http' && scheme.scheme === 'basic') {
    auth = { kind: 'basic', name: 'Authorization', placeholder: '$USERNAME:$PASSWORD' }
  }
  else if (scheme?.type === 'http' || scheme?.type === 'oauth2' || scheme?.type === 'openIdConnect') {
    auth = { kind: 'bearer', name: 'Authorization', placeholder: '$TOKEN' }
  }
  else if (scheme?.type === 'apiKey' && scheme.paramName && scheme.in !== 'cookie') {
    auth = { kind: scheme.in === 'query' ? 'query' : 'header', name: scheme.paramName, placeholder: '$API_KEY' }
  }

  return {
    method: operation.method.toUpperCase(),
    server: (model.servers[0]?.url ?? 'https://api.example.com').replace(/\/+$/, ''),
    path: operation.path,
    resolvedPath,
    pathParams,
    query,
    headers,
    ...(auth ? { auth } : {}),
    ...(operation.requestBody ? { contentType: operation.requestBody.contentType, body: operation.requestBody.example } : {}),
  }
}

/** The request as code in each language. */
export function codeSamples(request: RequestExample, languages: readonly OpenApiSampleLanguage[]): { language: OpenApiSampleLanguage, label: string, lang: string, code: string }[] {
  return languages.map((language) => {
    switch (language) {
      case 'curl':
        return { language, label: 'curl', lang: 'sh', code: curlOf(request) }
      case 'javascript':
        return { language, label: 'JavaScript', lang: 'js', code: fetchOf(request) }
      case 'python':
        return { language, label: 'Python', lang: 'python', code: pythonOf(request) }
    }
    return { language, label: language, lang: 'text', code: '' }
  })
}

function urlOf(request: RequestExample, withAuthQuery = true): string {
  const query = [...request.query]
  if (withAuthQuery && request.auth?.kind === 'query') {
    query.push({ name: request.auth.name, value: request.auth.placeholder })
  }
  const search = query.map(item => `${encodeURIComponent(item.name)}=${item.value.startsWith('$') ? item.value : encodeURIComponent(item.value)}`).join('&')
  return `${request.server}${request.resolvedPath}${search ? `?${search}` : ''}`
}

function headerList(request: RequestExample): { name: string, value: string }[] {
  const headers: { name: string, value: string }[] = []
  if (request.auth?.kind === 'bearer') {
    headers.push({ name: 'Authorization', value: `Bearer ${request.auth.placeholder}` })
  }
  else if (request.auth?.kind === 'basic') {
    headers.push({ name: 'Authorization', value: `Basic ${request.auth.placeholder}` })
  }
  else if (request.auth?.kind === 'header') {
    headers.push({ name: request.auth.name, value: request.auth.placeholder })
  }
  if (request.contentType) {
    headers.push({ name: 'Content-Type', value: request.contentType })
  }
  return [...headers, ...request.headers]
}

function bodyText(request: RequestExample, indent: string): string | undefined {
  if (request.body === undefined) {
    return undefined
  }
  if (typeof request.body === 'string') {
    return request.body
  }
  return JSON.stringify(request.body, null, 2).replaceAll('\n', `\n${indent}`)
}

function curlOf(request: RequestExample): string {
  const lines = [`curl${request.method === 'GET' ? '' : ` -X ${request.method}`} "${urlOf(request)}"`]
  for (const header of headerList(request)) {
    lines.push(`  -H "${header.name}: ${header.value}"`)
  }
  const body = bodyText(request, '  ')
  if (body !== undefined) {
    lines.push(`  -d '${body.replaceAll('\'', '\'\\\'\'')}'`)
  }
  return lines.join(' \\\n')
}

function fetchOf(request: RequestExample): string {
  const options: string[] = []
  if (request.method !== 'GET') {
    options.push(`  method: '${request.method}',`)
  }
  const headers = headerList(request).map(header => `    '${header.name}': ${header.value.includes('$') ? `\`${templateOf(header.value)}\`` : `'${header.value}'`},`)
  if (headers.length) {
    options.push(`  headers: {\n${headers.join('\n')}\n  },`)
  }
  if (request.body !== undefined) {
    options.push(typeof request.body === 'string'
      ? `  body: ${JSON.stringify(request.body)},`
      : `  body: JSON.stringify(${JSON.stringify(request.body, null, 2).replaceAll('\n', '\n  ')}),`)
  }
  const url = urlOf(request)
  const urlText = url.includes('$') ? `\`${templateOf(url)}\`` : `'${url}'`
  return `const response = await fetch(${urlText}${options.length ? `, {\n${options.join('\n')}\n}` : ''})\nconst data = await response.json()`
}

/** `Bearer $TOKEN` → `Bearer ${TOKEN}`, for a JavaScript template literal. */
function templateOf(text: string): string {
  return text.replaceAll(/\$(\w+)/g, (_match, name: string) => `\${${name}}`)
}

function pythonOf(request: RequestExample): string {
  const args = [`    "${request.server}${request.resolvedPath}",`]
  const params = [...request.query.map(item => [item.name, JSON.stringify(item.value)])]
  if (request.auth?.kind === 'query') {
    params.push([request.auth.name, envOf(request.auth.placeholder)])
  }
  if (params.length) {
    args.push(`    params={${params.map(([name, value]) => `"${name}": ${value}`).join(', ')}},`)
  }
  const headers = headerList(request).filter(header => !(request.body !== undefined && typeof request.body !== 'string' && header.name === 'Content-Type'))
  if (headers.length) {
    args.push(`    headers={${headers.map(header => `"${header.name}": ${header.value.includes('$') ? pythonTemplate(header.value) : JSON.stringify(header.value)}`).join(', ')}},`)
  }
  if (request.body !== undefined) {
    args.push(typeof request.body === 'string'
      ? `    data=${JSON.stringify(request.body)},`
      : `    json=${pythonLiteral(request.body, '    ')},`)
  }
  const call = `response = requests.${request.method.toLowerCase()}(\n${args.join('\n')}\n)\ndata = response.json()`
  return `${call.includes('os.environ') ? 'import os\n' : ''}import requests\n\n${call}`
}

function envOf(placeholder: string): string {
  return `os.environ["${placeholder.replace(/^\$/, '')}"]`
}

function pythonTemplate(value: string): string {
  return `f"${value.replaceAll(/\$(\w+)/g, '{os.environ["$1"]}')}"`
}

function pythonLiteral(value: unknown, indent: string): string {
  return JSON.stringify(value, null, 4)
    .replaceAll(/\btrue\b(?=(?:[^"]*"[^"]*")*[^"]*$)/g, 'True')
    .replaceAll(/\bfalse\b(?=(?:[^"]*"[^"]*")*[^"]*$)/g, 'False')
    .replaceAll(/\bnull\b(?=(?:[^"]*"[^"]*")*[^"]*$)/g, 'None')
    .replaceAll('\n', `\n${indent}`)
}
