import type { Comment, DeclarationReflection, SignatureReflection } from 'typedoc'
import type { ApiMember } from '../types'
import type { CommentContext } from './comment'
import { ReflectionKind } from 'typedoc'
import { partsToMarkdown, splitSummary, tagMarkdown } from './comment'
import { formatMethodSignature, formatType } from './format'

const MEMBER_KINDS: Partial<Record<ReflectionKind, ApiMember['kind']>> = {
  [ReflectionKind.Property]: 'property',
  [ReflectionKind.Method]: 'method',
  [ReflectionKind.Constructor]: 'constructor',
  [ReflectionKind.Accessor]: 'accessor',
  [ReflectionKind.EnumMember]: 'enum-member',
}

/** Members of an interface, class, enum or object type, in declaration order. */
export function readMembers(
  declaration: DeclarationReflection,
  context: CommentContext,
): ApiMember[] {
  const members: ApiMember[] = []
  for (const child of declaration.children ?? []) {
    if (child.flags.isPrivate || child.flags.isProtected) {
      continue
    }
    const kind = MEMBER_KINDS[child.kind]
    if (kind) {
      members.push(readMember(child, kind, context))
    }
  }
  for (const index of declaration.indexSignatures ?? []) {
    const keys = (index.parameters ?? []).map(parameter => `${parameter.name}: ${formatType(parameter.type)}`).join(', ')
    const type = formatType(index.type)
    members.push({
      name: `[${keys}]`,
      kind: 'index',
      signature: `[${keys}]: ${type}`,
      type,
      optional: false,
      readonly: Boolean(declaration.flags.isReadonly),
      summary: summaryOf(index.comment, context),
    })
  }
  return members
}

function readMember(
  child: DeclarationReflection,
  kind: ApiMember['kind'],
  context: CommentContext,
): ApiMember {
  const optional = Boolean(child.flags.isOptional)
  const readonly = Boolean(child.flags.isReadonly)
  const signatures = callSignatures(child)
  const comment = child.comment ?? signatures[0]?.comment ?? child.getSignature?.comment
  const deprecated = deprecatedText(comment, context)
  const base = {
    name: child.name,
    kind,
    optional,
    readonly,
    summary: summaryOf(comment, context),
    ...(deprecated === undefined ? {} : { deprecated }),
  }

  if (kind === 'method' || kind === 'constructor') {
    const name = kind === 'constructor' ? 'new ' : child.name
    return {
      ...base,
      signature: signatures.map(signature => formatMethodSignature(name, signature)).join('\n'),
      type: formatType(signatures[0]?.type),
    }
  }
  if (kind === 'accessor') {
    const type = formatType(child.getSignature?.type ?? child.setSignature?.parameters?.[0]?.type)
    const accessor = child.setSignature && !child.getSignature ? 'set' : 'get'
    return { ...base, signature: `${accessor} ${child.name}(): ${type}`, type, readonly: !child.setSignature }
  }
  if (kind === 'enum-member') {
    const value = child.type ? formatType(child.type) : ''
    return { ...base, signature: value ? `${child.name} = ${value}` : child.name, type: value }
  }
  const type = formatType(child.type)
  return {
    ...base,
    signature: `${readonly ? 'readonly ' : ''}${child.name}${optional ? '?' : ''}: ${type}`,
    type,
  }
}

function callSignatures(child: DeclarationReflection): SignatureReflection[] {
  if (child.signatures?.length) {
    return child.signatures
  }
  // A property whose type is a function type keeps its call signature on the type.
  if (child.type?.type === 'reflection' && child.type.declaration.signatures?.length) {
    return child.type.declaration.signatures
  }
  return []
}

function summaryOf(comment: Comment | undefined, context: CommentContext): string {
  return splitSummary(partsToMarkdown(comment?.summary, context)).summary
}

/** `@deprecated` text: an empty string when the tag has no note, undefined when it is absent. */
export function deprecatedText(comment: Comment | undefined, context: CommentContext): string | undefined {
  if (!comment) {
    return undefined
  }
  const text = tagMarkdown(comment, '@deprecated', context)
  if (text !== undefined) {
    return text
  }
  return comment.hasModifier('@deprecated' as never) ? '' : undefined
}
