const VERSION_RE = /^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/

/** Compares two semver versions; a prerelease sorts before its release. Unparsable versions sort by text. */
export function compareVersions(left: string, right: string): number {
  const a = VERSION_RE.exec(left)
  const b = VERSION_RE.exec(right)
  if (!a || !b) {
    return left < right ? -1 : left > right ? 1 : 0
  }
  for (let index = 1; index <= 3; index++) {
    const difference = Number(a[index]) - Number(b[index])
    if (difference !== 0) {
      return difference
    }
  }
  return comparePrerelease(a[4], b[4])
}

function comparePrerelease(left: string | undefined, right: string | undefined): number {
  if (left === right) {
    return 0
  }
  if (left === undefined) {
    return 1
  }
  if (right === undefined) {
    return -1
  }
  const leftParts = left.split('.')
  const rightParts = right.split('.')
  for (let index = 0; index < Math.max(leftParts.length, rightParts.length); index++) {
    const l = leftParts[index]
    const r = rightParts[index]
    if (l === undefined) {
      return -1
    }
    if (r === undefined) {
      return 1
    }
    const numeric = /^\d+$/.test(l) && /^\d+$/.test(r)
    const difference = numeric ? Number(l) - Number(r) : l < r ? -1 : l > r ? 1 : 0
    if (difference !== 0) {
      return difference
    }
  }
  return 0
}
