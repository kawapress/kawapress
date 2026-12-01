import type { OpenApiSnapshot, ParsedFacet } from './snapshot'
import { parseFacet } from './snapshot'

export type ChangeKind = 'breaking' | 'added' | 'deprecated' | 'changed'

export type ChangeReason
  = | 'operation-added'
    | 'operation-removed'
    | 'operation-deprecated'
    | 'removed'
    | 'type-changed'
    | 'required-added'
    | 'became-required'
    | 'added'
    | 'status-added'
    | 'status-removed'
    | 'deprecated'
    | 'became-optional'
    | 'undeprecated'

export interface ApiChange {
  kind: ChangeKind
  reason: ChangeReason
  /** `POST /orders`. */
  operation: string
  /** `request items[].quantity`; absent for operation-level changes. */
  subject?: string
  before?: string
  after?: string
}

export interface VersionChanges {
  version: string
  previous: string
  changes: ApiChange[]
}

/** Snapshots oldest first, by version number. */
export function sortSnapshots(snapshots: OpenApiSnapshot[]): OpenApiSnapshot[] {
  return [...snapshots].sort((a, b) => compareVersions(a.version, b.version))
}

/** Changes between each pair of neighbouring snapshots, newest first. */
export function versionChanges(snapshots: OpenApiSnapshot[]): VersionChanges[] {
  const sorted = sortSnapshots(snapshots)
  const result: VersionChanges[] = []
  for (let index = 1; index < sorted.length; index++) {
    result.push({ version: sorted[index].version, previous: sorted[index - 1].version, changes: diffSnapshots(sorted[index - 1], sorted[index]) })
  }
  return result.reverse()
}

const KIND_ORDER: Record<ChangeKind, number> = { breaking: 0, added: 1, deprecated: 2, changed: 3 }

export function diffSnapshots(before: OpenApiSnapshot, after: OpenApiSnapshot): ApiChange[] {
  const changes: ApiChange[] = []
  const keys = [...new Set([...Object.keys(before.operations), ...Object.keys(after.operations)])].sort()
  for (const key of keys) {
    const old = before.operations[key]
    const now = after.operations[key]
    if (!old) {
      changes.push({ kind: 'added', reason: 'operation-added', operation: key })
      continue
    }
    if (!now) {
      changes.push({ kind: 'breaking', reason: 'operation-removed', operation: key })
      continue
    }
    if (!old.includes('deprecated') && now.includes('deprecated')) {
      changes.push({ kind: 'deprecated', reason: 'operation-deprecated', operation: key })
    }
    changes.push(...diffFacets(key, old.filter(line => line !== 'deprecated'), now.filter(line => line !== 'deprecated')))
  }
  return changes.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind])
}

function diffFacets(operation: string, before: string[], after: string[]): ApiChange[] {
  const oldBySubject = new Map(before.map(line => [parseFacet(line).subject, parseFacet(line)]))
  const newBySubject = new Map(after.map(line => [parseFacet(line).subject, parseFacet(line)]))
  const changes: ApiChange[] = []
  const removedParents: string[] = []

  for (const [subject, old] of oldBySubject) {
    if (newBySubject.has(subject) || removedParents.some(parent => isInside(subject, parent))) {
      continue
    }
    removedParents.push(subject)
    const status = /^response \S+$/.test(subject)
    changes.push({ kind: 'breaking', reason: status ? 'status-removed' : 'removed', operation, subject, before: describe(old) })
  }
  const addedParents: string[] = []
  for (const [subject, now] of newBySubject) {
    const old = oldBySubject.get(subject)
    if (!old) {
      if (addedParents.some(parent => isInside(subject, parent))) {
        continue
      }
      addedParents.push(subject)
      const request = !subject.startsWith('response')
      if (/^response \S+$/.test(subject)) {
        changes.push({ kind: 'added', reason: 'status-added', operation, subject })
      }
      else if (request && now.required && !subject.endsWith(' body')) {
        changes.push({ kind: 'breaking', reason: 'required-added', operation, subject, after: describe(now) })
      }
      else if (!subject.endsWith(' body')) {
        changes.push({ kind: 'added', reason: 'added', operation, subject, after: describe(now) })
      }
      continue
    }
    if (old.type !== now.type) {
      changes.push({ kind: 'breaking', reason: 'type-changed', operation, subject, before: describe(old), after: describe(now) })
    }
    else if (!subject.startsWith('response') && !old.required && now.required) {
      changes.push({ kind: 'breaking', reason: 'became-required', operation, subject, before: describe(old), after: describe(now) })
    }
    else if (!subject.startsWith('response') && old.required && !now.required) {
      changes.push({ kind: 'changed', reason: 'became-optional', operation, subject, before: describe(old), after: describe(now) })
    }
    if (!old.deprecated && now.deprecated) {
      changes.push({ kind: 'deprecated', reason: 'deprecated', operation, subject })
    }
    else if (old.deprecated && !now.deprecated) {
      changes.push({ kind: 'changed', reason: 'undeprecated', operation, subject })
    }
  }
  return changes
}

/** `request items[].quantity` is inside `request items`. */
function isInside(subject: string, parent: string): boolean {
  return subject.startsWith(`${parent}.`) || subject.startsWith(`${parent}[]`) || (/^response \S+$/.test(parent) && subject.startsWith(`${parent} `))
}

function describe(facet: ParsedFacet): string {
  return `${facet.type}${facet.required ? ' (required)' : ''}`
}

/**
 * The version each operation and facet subject first appears in. The oldest
 * snapshot is the starting point and tells nothing, so only later ones count.
 */
export function inferSince(snapshots: OpenApiSnapshot[]): { operations: Map<string, string>, subjects: Map<string, string> } {
  const sorted = sortSnapshots(snapshots)
  const operations = new Map<string, string>()
  const subjects = new Map<string, string>()
  if (sorted.length === 0) {
    return { operations, subjects }
  }
  const seenOperations = new Set(Object.keys(sorted[0].operations))
  const seenSubjects = new Set(Object.entries(sorted[0].operations).flatMap(([key, lines]) => lines.map(line => `${key}|${parseFacet(line).subject}`)))
  for (const snapshot of sorted.slice(1)) {
    for (const [key, lines] of Object.entries(snapshot.operations)) {
      if (!seenOperations.has(key)) {
        seenOperations.add(key)
        operations.set(key, snapshot.version)
      }
      for (const line of lines) {
        const id = `${key}|${parseFacet(line).subject}`
        if (!seenSubjects.has(id)) {
          seenSubjects.add(id)
          if (!operations.has(key) || operations.get(key) !== snapshot.version) {
            subjects.set(id, snapshot.version)
          }
        }
      }
    }
  }
  return { operations, subjects }
}

/** Numeric comparison of dotted versions; pre-release tags sort before the release. */
export function compareVersions(a: string, b: string): number {
  const [mainA, preA = ''] = a.replace(/^v/, '').split('-', 2)
  const [mainB, preB = ''] = b.replace(/^v/, '').split('-', 2)
  const partsA = mainA.split('.').map(Number)
  const partsB = mainB.split('.').map(Number)
  for (let index = 0; index < Math.max(partsA.length, partsB.length); index++) {
    const difference = (partsA[index] || 0) - (partsB[index] || 0)
    if (difference !== 0 && !Number.isNaN(difference)) {
      return difference
    }
  }
  if (preA === preB) {
    return a.localeCompare(b)
  }
  return preA === '' ? 1 : preB === '' ? -1 : preA.localeCompare(preB)
}
