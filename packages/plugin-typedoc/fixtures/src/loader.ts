/** Where a loader reads from. */
export interface LoaderBase {
  /** Root folder of the site. */
  root: string
}

/** What a loader gets while it runs. */
export interface LoaderContext extends LoaderBase {
  /** Reads a file and watches it. */
  read: (path: string) => Promise<string>
  /** The loader that is running; lists its own context again. */
  parent?: LoaderContext
}

/** A loader that runs on demand. */
export interface Loader<T> {
  /** Name shown in logs. */
  name?: string
  /**
   * Produces the data.
   * @defaultValue `undefined`
   */
  load: (context: LoaderContext) => Promise<T>
  /** Inline settings. */
  settings?: {
    /** Retries before giving up. */
    retries: number
  }
}

/**
 * Declares a loader that reads local files.
 * @usage Read local files
 * @param loader - The loader to declare.
 * @returns The same loader.
 * @example
 * ```ts
 * import { defineLoader } from 'fixture-lib'
 *
 * export default defineLoader({ load: async ({ read }) => read('a.txt') })
 * ```
 * @remarks Runs once per build.
 * @category Loading
 */
export function defineLoader<T>(loader: Loader<T>): Loader<T>
/**
 * Declares a loader that watches a pattern and reloads whenever a file that matches it changes while the site is being served.
 * @usage Watch a pattern
 * @param pattern - Files to watch.
 * @param loader - The loader to declare, called with the matching files.
 */
export function defineLoader<T>(pattern: string, loader: (files: string[]) => Promise<T>): Loader<T>
export function defineLoader(...args: unknown[]): unknown {
  return args[args.length - 1]
}

/** Settings of a tracked loader. */
export interface TrackedLoader {
  /** Name shown in logs. */
  name: string
  /** Only there to tell overloads apart. */
  watch?: undefined
  /** Never set. */
  legacy?: never
  /** Options with a hidden field inside. */
  options?: { /** Visible. */ shown: boolean, hidden?: undefined }
}

/**
 * Starts a tracked loader.
 * @param loader - The loader.
 * @category Loading
 */
export function track(loader: TrackedLoader): void {
  void loader
}
