import type {
  DeclarationReflection,
  ParameterReflection,
  SignatureReflection,
  SomeType,
  TypeParameterReflection,
} from 'typedoc'

/** Longest line the formatter keeps on a single line before it breaks parameters or unions. */
const MAX_LINE = 80
const INDENT = '  '

/** `<T extends X = D>`, or an empty string without type parameters. */
export function formatTypeParameters(parameters: readonly TypeParameterReflection[] | undefined): string {
  if (!parameters?.length) {
    return ''
  }
  const text = parameters.map((parameter) => {
    const modifier = parameter.flags.isConst ? 'const ' : ''
    const constraint = parameter.type ? ` extends ${formatType(parameter.type)}` : ''
    const fallback = parameter.default ? ` = ${formatType(parameter.default)}` : ''
    return `${modifier}${parameter.name}${constraint}${fallback}`
  })
  return `<${text.join(', ')}>`
}

/** Type text on one line; TypeDoc's own printer decides how each kind reads. */
export function formatType(type: SomeType | undefined): string {
  if (!type) {
    return 'any'
  }
  // TypeDoc prints a function type without its type parameters.
  if (type.type === 'reflection' && type.declaration.signatures?.length === 1 && !type.declaration.children?.length) {
    const [signature] = type.declaration.signatures
    return `${formatTypeParameters(signature.typeParameters)}(${(signature.parameters ?? []).map(formatParameter).join(', ')}) => ${signature.type ? formatType(signature.type) : 'void'}`
  }
  return singleQuoted(type.toString())
}

/** TypeDoc prints string literals with double quotes; the API reads with single quotes. */
function singleQuoted(text: string): string {
  return text.replaceAll(/"([^"'\\]*)"/g, '\'$1\'')
}

export function formatParameter(parameter: ParameterReflection): string {
  const rest = parameter.flags.isRest ? '...' : ''
  const optional = parameter.flags.isOptional || parameter.defaultValue !== undefined ? '?' : ''
  return `${rest}${parameter.name}${optional}: ${formatType(parameter.type)}`
}

/** `(a: A, b?: B): R`, with parameters on their own lines when the line would be long. */
export function formatCallSignature(signature: SignatureReflection): string {
  const head = formatTypeParameters(signature.typeParameters)
  const parameters = (signature.parameters ?? []).map(formatParameter)
  const returns = signature.type ? formatType(signature.type) : 'void'
  const oneLine = `${head}(${parameters.join(', ')}): ${returns}`
  if (oneLine.length <= MAX_LINE || parameters.length < 2) {
    return oneLine
  }
  const lines = parameters.map(parameter => `${INDENT}${parameter},`).join('\n')
  return `${head}(\n${lines}\n): ${returns}`
}

/** `function name<T>(...): R` for one overload. */
export function formatFunctionSignature(name: string, signature: SignatureReflection): string {
  return `function ${name}${formatCallSignature(signature)}`
}

/** `name(...): R` of a method overload, or `new (...)` for a constructor. */
export function formatMethodSignature(name: string, signature: SignatureReflection): string {
  return `${name}${formatCallSignature(signature)}`
}

/** `name(a: A, b?: B): R` on a single line, however long. */
export function formatOneLineSignature(name: string, signature: SignatureReflection): string {
  const parameters = (signature.parameters ?? []).map(formatParameter).join(', ')
  return `${name}${formatTypeParameters(signature.typeParameters)}(${parameters}): ${signature.type ? formatType(signature.type) : 'void'}`
}

/** `type Name<T> = ...` with object types and long unions spread over lines. */
export function formatTypeAlias(
  name: string,
  typeParameters: readonly TypeParameterReflection[] | undefined,
  type: SomeType | undefined,
): string {
  const body = formatTypeBody(type)
  return `type ${name}${formatTypeParameters(typeParameters)} =${body.startsWith('\n') ? '' : ' '}${body}`
}

/** `const name: Type`; the value is not part of the API. */
export function formatVariable(name: string, isConst: boolean, type: SomeType | undefined): string {
  return `${isConst ? 'const' : 'let'} ${name}: ${formatTypeBody(type)}`
}

export function formatHeritage(
  keyword: 'extends' | 'implements',
  types: readonly SomeType[] | undefined,
): string {
  return types?.length ? ` ${keyword} ${types.map(formatType).join(', ')}` : ''
}

function formatTypeBody(type: SomeType | undefined): string {
  if (!type) {
    return 'any'
  }
  if (type.type === 'reflection') {
    const text = formatObjectType(type.declaration) ?? formatFunctionType(type.declaration)
    if (text) {
      return text
    }
  }
  const text = formatType(type)
  if (type.type === 'union' && text.length > MAX_LINE) {
    return `\n${type.types.map(member => `${INDENT}| ${formatType(member)}`).join('\n')}`
  }
  return text
}

/** `{ a: string; b?: number }` over several lines; undefined for function types and empty objects. */
function formatObjectType(declaration: DeclarationReflection): string | undefined {
  const members = declaration.children ?? []
  if (members.length === 0 || declaration.signatures?.length) {
    return undefined
  }
  const lines = members.map((member) => {
    const optional = member.flags.isOptional ? '?' : ''
    const readonly = member.flags.isReadonly ? 'readonly ' : ''
    return `${INDENT}${readonly}${member.name}${optional}: ${formatType(member.type)}`
  })
  const oneLine = `{ ${members.map(member => `${member.name}${member.flags.isOptional ? '?' : ''}: ${formatType(member.type)}`).join('; ')} }`
  return oneLine.length <= MAX_LINE ? oneLine : `{\n${lines.join('\n')}\n}`
}

/** `(a: A) => R` for a function type, with parameters and a long return type on their own lines. */
function formatFunctionType(declaration: DeclarationReflection): string | undefined {
  const [signature] = declaration.signatures ?? []
  if (!signature || declaration.signatures?.length !== 1 || declaration.children?.length) {
    return undefined
  }
  const head = formatTypeParameters(signature.typeParameters)
  const parameters = (signature.parameters ?? []).map(formatParameter)
  const returns = signature.type ? formatType(signature.type) : 'void'
  const oneLine = `${head}(${parameters.join(', ')}) => ${returns}`
  if (oneLine.length <= MAX_LINE) {
    return oneLine
  }
  const list = parameters.length > 1 || `${head}(${parameters.join(', ')})`.length > MAX_LINE
    ? `(\n${parameters.map(parameter => `${INDENT}${parameter},`).join('\n')}\n)`
    : `(${parameters.join(', ')})`
  const separator = list.endsWith(')') && returns.length > MAX_LINE / 2 ? ` =>\n${INDENT}` : ' => '
  return `${head}${list}${separator}${returns}`
}
