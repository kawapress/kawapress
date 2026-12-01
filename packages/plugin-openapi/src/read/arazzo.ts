import type { OpenApiModel, OpenApiWorkflow, WorkflowStep, WorkflowValue } from '../types'
import type { Json } from './document'
import { asString, isObject, readPointer } from './document'
import { HTTP_METHODS, slugify } from './model'

/** Key of the placeholder objects that stand for runtime expressions inside a step payload. */
export const EXPRESSION_KEY = '$kawa'

const INPUT_RE = /^\{?\$inputs\.([\w-]+)\}?$/
const OUTPUT_RE = /^\{?\$steps\.([\w-]+)\.outputs\.([\w-]+)\}?$/
const BODY_POINTER_RE = /^\$response\.body#(\/.*)?$/
const STATUS_RE = /^\$statusCode\s*==\s*(\d{3})$/

/**
 * Reads the workflows of an Arazzo 1.x document and checks that every step
 * calls an operation of the model.
 */
export function readArazzo(document: Json, file: string, model: OpenApiModel): OpenApiWorkflow[] {
  if (!/^1\./.test(asString(document.arazzo))) {
    throw new Error(`${file}: only Arazzo 1.x documents are supported, found ${document.arazzo ? `arazzo: ${String(document.arazzo)}` : 'no "arazzo" field'}.`)
  }
  const operationIds = new Set(model.operations.map(operation => operation.id))
  const byPath = new Map(model.operations.filter(operation => !operation.webhook).map(operation => [`${operation.path} ${operation.method}`, operation.id]))

  return (Array.isArray(document.workflows) ? document.workflows : []).filter(isObject).map((workflow, index): OpenApiWorkflow => {
    const id = asString(workflow.workflowId) || `workflow-${index + 1}`
    const where = `${file}: workflow "${id}"`
    const stepIds = new Set<string>()
    const steps = (Array.isArray(workflow.steps) ? workflow.steps : []).filter(isObject).map((step, stepIndex): WorkflowStep => {
      const stepId = asString(step.stepId) || `step-${stepIndex + 1}`
      const operation = operationOf(step, operationIds, byPath, `${where}, step "${stepId}"`)
      const result: WorkflowStep = {
        id: stepId,
        description: asString(step.description),
        operation,
        parameters: (Array.isArray(step.parameters) ? step.parameters : []).filter(isObject).map(parameter => ({
          name: asString(parameter.name),
          ...(parameter.in ? { in: asString(parameter.in) } : {}),
          value: valueOf(parameter.value),
        })),
        outputs: Object.entries(isObject(step.outputs) ? step.outputs : {}).map(([name, expression]) => {
          const text = String(expression)
          const pointer = BODY_POINTER_RE.exec(text)
          return { name, expression: text, ...(pointer ? { pointer: pointer[1] ?? '' } : {}) }
        }),
      }
      if (isObject(step.requestBody) && step.requestBody.payload !== undefined) {
        result.payload = mapPayload(step.requestBody.payload)
      }
      const status = (Array.isArray(step.successCriteria) ? step.successCriteria : [])
        .filter(isObject)
        .map(criterion => STATUS_RE.exec(asString(criterion.condition).trim()))
        .find(Boolean)
      if (status) {
        result.status = status[1]
      }
      for (const reference of referencesOf(result)) {
        if (!stepIds.has(reference.step)) {
          throw new Error(`${where}, step "${stepId}" uses $steps.${reference.step}.outputs.${reference.output}, but no earlier step is called "${reference.step}".`)
        }
      }
      stepIds.add(stepId)
      return result
    })

    const inputs = isObject(workflow.inputs) && isObject(workflow.inputs.properties) ? workflow.inputs.properties : {}
    return {
      id,
      slug: slugify(id) || `workflow-${index + 1}`,
      summary: asString(workflow.summary),
      description: asString(workflow.description),
      file,
      inputs: Object.entries(inputs).map(([name, schema]) => ({
        name,
        type: isObject(schema) ? asString(schema.type) || 'any' : 'any',
        description: isObject(schema) ? asString(schema.description) : '',
        ...(isObject(schema) && (schema.default !== undefined || schema.example !== undefined) ? { example: schema.default ?? schema.example } : {}),
      })),
      steps,
    }
  })
}

/** Every `$steps.<id>.outputs.<name>` a step reads. */
export function referencesOf(step: WorkflowStep): { step: string, output: string }[] {
  const found: { step: string, output: string }[] = []
  const visit = (value: unknown): void => {
    if (isExpression(value)) {
      const expression = value[EXPRESSION_KEY]
      if (expression.kind === 'output') {
        found.push({ step: expression.step, output: expression.output })
      }
    }
    else if (Array.isArray(value)) {
      value.forEach(visit)
    }
    else if (isObject(value)) {
      Object.values(value).forEach(visit)
    }
  }
  for (const parameter of step.parameters) {
    visit({ [EXPRESSION_KEY]: parameter.value })
  }
  visit(step.payload)
  return found
}

export function isExpression(value: unknown): value is { [EXPRESSION_KEY]: WorkflowValue } {
  return isObject(value) && Object.keys(value).length === 1 && isObject(value[EXPRESSION_KEY])
}

/** The value a step output points at in an example response body. */
export function outputValue(step: WorkflowStep, output: string, body: unknown): unknown {
  const found = step.outputs.find(item => item.name === output)
  return found?.pointer === undefined ? undefined : readPointer(body, found.pointer)
}

function valueOf(value: unknown): WorkflowValue {
  if (typeof value === 'string') {
    const input = INPUT_RE.exec(value.trim())
    if (input) {
      return { kind: 'input', name: input[1] }
    }
    const output = OUTPUT_RE.exec(value.trim())
    if (output) {
      return { kind: 'output', step: output[1], output: output[2] }
    }
  }
  return { kind: 'literal', value }
}

function mapPayload(value: unknown): unknown {
  if (typeof value === 'string') {
    const parsed = valueOf(value)
    return parsed.kind === 'literal' ? value : { [EXPRESSION_KEY]: parsed }
  }
  if (Array.isArray(value)) {
    return value.map(mapPayload)
  }
  if (isObject(value)) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, mapPayload(item)]))
  }
  return value
}

function operationOf(step: Json, ids: Set<string>, byPath: Map<string, string>, where: string): string {
  if (typeof step.workflowId === 'string') {
    throw new TypeError(`${where} calls another workflow; only steps that call an operation are supported.`)
  }
  if (typeof step.operationId === 'string') {
    const id = step.operationId.split('.').pop()!
    if (!ids.has(id)) {
      throw new Error(`${where} calls the operation "${step.operationId}", which the OpenAPI document does not have.`)
    }
    return id
  }
  if (typeof step.operationPath === 'string') {
    const pointer = step.operationPath.split('#')[1] ?? ''
    const segments = pointer.split('/').filter(Boolean).map(segment => decodeURIComponent(segment).replaceAll('~1', '/').replaceAll('~0', '~'))
    const method = segments.at(-1) ?? ''
    const path = segments.at(-2) ?? ''
    const id = segments[0] === 'paths' && HTTP_METHODS.includes(method as never) ? byPath.get(`${path} ${method}`) : undefined
    if (!id) {
      throw new Error(`${where} has the operationPath "${step.operationPath}", which does not point at an operation of the OpenAPI document.`)
    }
    return id
  }
  throw new Error(`${where} has neither an operationId nor an operationPath.`)
}
