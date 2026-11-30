/**
 * Counts things.
 * @category Counting
 */
export class Counter<T = number> {
  /** Current value. */
  value: T
  private secret = 1

  constructor(start: T) {
    this.value = start
  }

  /** Adds one. */
  increment(): void {
    this.secret += 1
  }
}
