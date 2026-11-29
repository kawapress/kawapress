import type { DeclarationReflection, SignatureReflection, SomeType } from 'typedoc'

/**
 * Ids of the reflections a declaration's types mention: parameter, return and
 * member types, type parameter bounds and base types.
 */
export function collectReferenceTargets(declaration: DeclarationReflection): Set<number> {
  const found = new Set<number>()
  const seen = new Set<unknown>()

  function visitType(type: SomeType | undefined): void {
    if (!type || seen.has(type)) {
      return
    }
    seen.add(type)
    switch (type.type) {
      case 'reference':
        if (type.reflection) {
          found.add(type.reflection.id)
        }
        type.typeArguments?.forEach(visitType)
        break
      case 'array':
      case 'optional':
      case 'rest':
        visitType(type.elementType)
        break
      case 'union':
      case 'intersection':
        type.types.forEach(visitType)
        break
      case 'tuple':
        type.elements.forEach(visitType)
        break
      case 'namedTupleMember':
        visitType(type.element)
        break
      case 'typeOperator':
        visitType(type.target)
        break
      case 'indexedAccess':
        visitType(type.objectType)
        visitType(type.indexType)
        break
      case 'conditional':
        visitType(type.checkType)
        visitType(type.extendsType)
        visitType(type.trueType)
        visitType(type.falseType)
        break
      case 'mapped':
        visitType(type.parameterType)
        visitType(type.templateType)
        visitType(type.nameType)
        break
      case 'predicate':
        visitType(type.targetType)
        break
      case 'query':
        visitType(type.queryType)
        break
      case 'templateLiteral':
        type.tail.forEach(([part]) => visitType(part))
        break
      case 'reflection':
        visitDeclaration(type.declaration)
        break
    }
  }

  function visitSignature(signature: SignatureReflection): void {
    signature.typeParameters?.forEach((parameter) => {
      visitType(parameter.type)
      visitType(parameter.default)
    })
    signature.parameters?.forEach(parameter => visitType(parameter.type))
    visitType(signature.type)
  }

  function visitDeclaration(current: DeclarationReflection): void {
    if (seen.has(current)) {
      return
    }
    seen.add(current)
    current.typeParameters?.forEach((parameter) => {
      visitType(parameter.type)
      visitType(parameter.default)
    })
    visitType(current.type)
    current.extendedTypes?.forEach(visitType)
    current.implementedTypes?.forEach(visitType)
    current.signatures?.forEach(visitSignature)
    if (current.getSignature) {
      visitSignature(current.getSignature)
    }
    if (current.setSignature) {
      visitSignature(current.setSignature)
    }
    current.indexSignatures?.forEach(visitSignature)
    current.children?.forEach(visitDeclaration)
  }

  visitDeclaration(declaration)
  return found
}
