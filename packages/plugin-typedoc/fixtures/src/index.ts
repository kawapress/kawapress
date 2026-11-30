/**
 * Fixture library for the reader tests.
 *
 * It has a second paragraph that belongs to the description.
 * @packageDocumentation
 */

import type { Options } from './options'

export { Counter } from './counter'
export { defineLoader, track } from './loader'
export type { Loader, LoaderBase, LoaderContext, TrackedLoader } from './loader'
export type { Options } from './options'
export { walk } from './tree'
export type { TreeNode } from './tree'

/**
 * Creates a thing from a name.
 *
 * Second paragraph with a link to {@link Options} and a broken {@link Missing}.
 * @param name - Name of the thing.
 * @param options - How to create it.
 * @returns The new thing.
 * @example
 * ```ts
 * const thing = createThing('a')
 * ```
 * @since 1.0.0
 * @category Creating
 */
export function createThing(name: string, options?: Options): Thing
/**
 * Creates a thing from a number.
 * @category Creating
 */
export function createThing(id: number): Thing
export function createThing(input: string | number): Thing {
  return { name: String(input), rename() {}, remove: async () => {} }
}

/**
 * A thing.
 * @category Creating
 */
export interface Thing {
  /** Name of the thing. */
  name: string
  /** Optional size. */
  size?: 'small' | 'large'
  readonly id?: number
  /**
   * Renames the thing.
   * @deprecated use name directly
   */
  rename: (next: string) => void
  /** Removes the thing. */
  remove: (force?: boolean) => Promise<void>
}

/**
 * Old way to do it.
 * @deprecated
 */
export const legacy = 1

/** Kinds of things. */
export type ThingKind = 'plain' | 'fancy'

/**
 * Not documented in public.
 * @internal
 */
export function secret(): void {}

/**
 * Hidden.
 * @hidden
 */
export function hidden(): void {}

/** Speed of work. */
export enum Mode {
  /** Fast. */
  Fast = 'fast',
  Slow = 'slow',
}

/**
 * Looks up the value that belongs to a key and hands it back untouched, which is too long to work as a title.
 * @category Creating
 */
export function hasNoTitle(key: string): string {
  return key
}
