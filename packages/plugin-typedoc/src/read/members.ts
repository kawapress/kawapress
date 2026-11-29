import type { Comment, DeclarationReflection, SignatureReflection, SomeType } from 'typedoc'
import type { ApiField, ApiMember } from '../types'
import type { CommentContext } from './comment'
import { ReflectionKind } from 'typedoc'
import { visibleMembers } from '../types'
import { partsToMarkdown, splitSummary, tagMarkdown } from './comment'
import { formatMethodSignature, formatOneLineSignature, formatType } from './format'

const MEMBER_KINDS: Partial<Record<ReflectionKind, ApiMember['kind']>> = {
  [ReflectionKind.Property]: 'property',
  [ReflectionKind.Method]: 'method',
  [ReflectionKind.Constructor]: 'constructor',
  [ReflectionKind.Accessor]: 'accessor',
  [ReflectionKind.EnumMember]: 'enum-member',
}

/** Levels of fields spelled out in place: the object itself and one more below it. */
const MAX_DEPTH = 2

/** Where a list of fields sits while it is read, so nested lists stay shallow and never loop. */
export interface ExpandState {
  /** 1 for the fields of a parameter or a symbol, 2 for the fields below one of them. */
  depth: number
  /** Declarations being spelled out on the way down. */
  trail: ReadonlySet<number>
}

export const TOP_LEVEL: ExpandState = { depth: 1, trail: new Set() }

/** Members of an interface, class, enum or object type, in declaration order. */
export function readMembers(
  declaration: DeclarationReflection,
  context: CommentContext,
  state: ExpandState = TOP_LEVEL,
): ApiMember[] {
  const inner: ExpandState = { depth: state.depth, trail: new Set([...state.trail, declaration.id]) }
  const members: ApiMember[] = []
  for (const child of declaration.children ?? []) {
    if (child.flags.isPrivate || child.flags.isProtected) {
      continue
    }
    const kind = MEMBER_KINDS[child.kind]
    if (kind) {
      const member = readMember(child, kind, context, inner)
      members.push(isDiscriminant(child) ? { ...member, hidden: true } : member)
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

/** An optional property typed `undefined` or `never` only tells overloads apart; readers never pass it. */
function isDiscriminant(child: DeclarationReflection): boolean {
  const { type } = child
  return child.kind === ReflectionKind.Property
    && Boolean(child.flags.isOptional)
    && type?.type === 'intrinsic'
    && (type.name === 'undefined' || type.name === 'never')
}

/** The part of a member a field list shows. */
export function toField(member: ApiMember): ApiField {
  const { kind: _kind, signature: _signature, readonly: _readonly, hidden: _hidden, ...field } = member
  return field
}


/**
 * The declarations whose members make up the fields of `type`: an inline
 * object type, an interface or an object type alias of the analysed sources,
 * and the parts of an intersection. `T | undefined` reads as `T`.
 */
export function objectDeclarations(type: SomeType | undefined): DeclarationReflection[] {
  switch (type?.type) {
    case 'reflection':
      return type.declaration.children?.length && !type.declaration.signatures?.length ? [type.declaration] : []
    case 'reference': {
      const target = type.reflection
      if (!target?.isDeclaration()) {
        return []
      }
      if (target.kind === ReflectionKind.Interface) {
        return [target]
      }
      return target.kind === ReflectionKind.TypeAlias ? objectDeclarations(target.type) : []
    }
    case 'intersection':
      return type.types.flatMap(objectDeclarations)
    case 'optional':
      return objectDeclarations(type.elementType)
    case 'union': {
      const rest = type.types.filter(member => !(member.type === 'intrinsic' && (member.name === 'undefined' || member.name === 'null')))
      return rest.length === 1 ? objectDeclarations(rest[0]) : []
    }
    default:
      return []
  }
}

/** The fields of the object types in `type`, or undefined when it has none or the list would go deeper than two levels. */
export function readFieldsOfType(
  type: SomeType | undefined,
  context: CommentContext,
  state: ExpandState,
): ApiField[] | undefined {
  if (state.depth > MAX_DEPTH) {
    return undefined
  }
  const declarations = objectDeclarations(type).filter(declaration => !state.trail.has(declaration.id))
  const fields = new Map<string, ApiField>()
  for (const declaration of declarations) {
    for (const member of visibleMembers(readMembers(declaration, context, state))) {
      if (!fields.has(member.name)) {
        fields.set(member.name, toField(member))
      }
    }
  }
  return fields.size > 0 ? [...fields.values()] : undefined
}

/** The nested fields a function's first parameter, or an inline object type, spells out. */
export function expandNested(
  type: SomeType | undefined,
  signatures: readonly SignatureReflection[],
  context: CommentContext,
  state: ExpandState,
): Pick<ApiField, 'fields' | 'fieldsParam'> {
  const next: ExpandState = { depth: state.depth + 1, trail: state.trail }
  const first = signatures[0]?.parameters?.[0]
  if (first) {
    const fields = readFieldsOfType(first.type, context, next)
    return fields ? { fieldsParam: first.name, fields } : {}
  }
  // Only an object type written in place is spelled out; one that has a name is a field list of its own.
  if (type?.type === 'reflection') {
    const fields = readFieldsOfType(type, context, next)
    return fields ? { fields } : {}
  }
  return {}
}

function readMember(
  child: DeclarationReflection,
  kind: ApiMember['kind'],
  context: CommentContext,
  state: ExpandState,
): ApiMember {
  const optional = Boolean(child.flags.isOptional)
  const readonly = Boolean(child.flags.isReadonly)
  const signatures = callSignatures(child)
  const comment = child.comment ?? signatures[0]?.comment ?? child.getSignature?.comment
  const deprecated = deprecatedText(comment, context)
  const defaultValue = defaultValueOf(comment, context)
  const base = {
    name: child.name,
    kind,
    optional,
    readonly,
    summary: summaryOf(comment, context),
    ...(defaultValue ? { defaultValue } : {}),
    ...(deprecated === undefined ? {} : { deprecated }),
  }

  if (kind === 'method' || kind === 'constructor') {
    const name = kind === 'constructor' ? 'new ' : child.name
    return {
      ...base,
      signature: signatures.map(signature => formatMethodSignature(name, signature)).join('\n'),
      type: formatType(signatures[0]?.type),
      callSignature: signatures.map(signature => formatOneLineSignature(name, signature)).join('\n'),
      ...expandNested(undefined, signatures, context, state),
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
    ...(signatures.length > 0
      ? { callSignature: signatures.map(signature => formatOneLineSignature(child.name, signature)).join('\n') }
      : {}),
    ...expandNested(child.type, signatures, context, state),
  }
}

/** `@defaultValue` text without the code fence or backticks people wrap it in. */
function defaultValueOf(comment: Comment | undefined, context: CommentContext): string | undefined {
  const text = tagMarkdown(comment, '@defaultValue', context)
    ?.replaceAll(/^`{3}\w*\n|\n`{3}$/g, '')
    .replace(/^`([^`]*)`$/, '$1')
    .trim()
  return text || undefined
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
