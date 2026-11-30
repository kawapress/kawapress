import type { ParameterReflection, SignatureReflection } from 'typedoc'
import type { ApiField, ApiParameter, ApiUsage } from '../types'
import type { CommentContext } from './comment'
import { partsToMarkdown, splitSummary, tagMarkdown, tagsMarkdown } from './comment'
import { formatFunctionSignature, formatOneLineSignature, formatType } from './format'
import { expandNested, readFieldsOfType, TOP_LEVEL } from './members'

/** Longest first sentence that still works as the title of a usage. */
const MAX_TITLE_LENGTH = 40

/** Block tag that names a usage. */
export const USAGE_TAG = '@usage'

/** One usage per overload, each read from the comment of that overload. */
export function readUsages(
  name: string,
  signatures: readonly SignatureReflection[],
  pageSummary: string,
  context: CommentContext,
): ApiUsage[] {
  return signatures.map((signature) => {
    const summary = splitSummary(partsToMarkdown(signature.comment?.summary, context)).summary
    const title = tagMarkdown(signature.comment, USAGE_TAG, context)?.split('\n')[0].trim() || shortFirstSentence(summary)
    const returns = tagMarkdown(signature.comment, '@returns', context)
    return {
      ...(title ? { title } : {}),
      // The page already says what its own summary says; so does a title that is the whole summary.
      summary: summary === pageSummary || sameSentence(summary, title) ? '' : summary,
      signature: formatFunctionSignature(name, signature),
      parameters: (signature.parameters ?? []).map(parameter => readParameter(parameter, context)),
      ...(returns ? { returns } : {}),
      returnType: formatType(signature.type),
      examples: [...new Set(tagsMarkdown(signature.comment, '@example', context))],
    }
  })
}

function readParameter(parameter: ParameterReflection, context: CommentContext): ApiParameter {
  const { type } = parameter
  const calls = type?.type === 'reflection' ? type.declaration.signatures ?? [] : []
  const objectFields = calls.length > 0 ? undefined : readFieldsOfType(type, context, TOP_LEVEL)
  const nested: Pick<ApiField, 'fields' | 'fieldsParam'> = calls.length > 0
    ? expandNested(type, calls, context, TOP_LEVEL)
    : objectFields ? { fields: objectFields } : {}
  return {
    name: parameter.flags.isRest ? `...${parameter.name}` : parameter.name,
    type: formatType(type),
    optional: Boolean(parameter.flags.isOptional) || parameter.defaultValue !== undefined,
    ...(parameter.defaultValue === undefined ? {} : { defaultValue: parameter.defaultValue }),
    summary: splitSummary(partsToMarkdown(parameter.comment?.summary, context)).summary,
    ...(calls.length > 0 ? { callSignature: calls.map(call => formatOneLineSignature(parameter.name, call)).join('\n') } : {}),
    ...nested,
  }
}

/** The first sentence of `summary` without its period, when it is short enough to label a tab. */
function shortFirstSentence(summary: string): string | undefined {
  const sentence = /^[^\n]*?(?:[.!?。！？](?=\s|$)|$)/.exec(summary)?.[0].replace(/[.。]$/, '').trim() ?? ''
  return sentence && sentence.length <= MAX_TITLE_LENGTH && !/[`[\]]/.test(sentence) ? sentence : undefined
}

function sameSentence(summary: string, title: string | undefined): boolean {
  return Boolean(title) && summary.replace(/[.。]$/, '').trim() === title
}
