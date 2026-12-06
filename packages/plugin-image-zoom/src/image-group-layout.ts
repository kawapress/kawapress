/** Box of a grid image group, in CSS pixels. */
export interface ImageGroupBox {
  /** Inner width of the group. */
  width: number
  /** Gap between images. */
  gap: number
  /** Narrowest an image column may get before the row drops a column. */
  minWidth: number
  /** Images per row at most. */
  columns: number
}

/**
 * Columns that fit in a row, matching the CSS grid fallback: `auto-fill` with
 * columns no narrower than `minWidth`, and never more than `columns`.
 */
export function imageGroupColumnCount(box: ImageGroupBox): number {
  const { width, gap, minWidth, columns } = box
  const share = Math.min(width, Math.max(minWidth, (width - (columns - 1) * gap) / columns))
  const count = Math.floor((width + gap) / (share + gap) + 1e-6)
  return Math.min(Math.max(count, 1), columns)
}

/** Rounds down to a tenth of a pixel, so rounding never pushes an image onto the next row. */
function floorWidth(value: number): number {
  return Math.floor(value * 10) / 10
}

/**
 * Widths that give every image in a row the same height and fill the row:
 * each image is as wide as its aspect ratio (width over height) times the row
 * height. A short last row keeps the height of the full rows instead of
 * stretching its few images across the whole width.
 */
export function justifyImageRows(aspects: readonly number[], box: ImageGroupBox): number[] {
  const count = imageGroupColumnCount(box)
  const share = (box.width - (count - 1) * box.gap) / count
  const widths: number[] = []
  let fullHeights = 0
  let fullRows = 0

  for (let start = 0; start < aspects.length; start += count) {
    const row = aspects.slice(start, start + count)
    const total = row.reduce((sum, aspect) => sum + aspect, 0)
    const fill = (box.width - (row.length - 1) * box.gap) / total
    let height = fill
    if (row.length === count) {
      fullHeights += fill
      fullRows += 1
    }
    else {
      const usual = fullRows > 0 ? fullHeights / fullRows : share * row.length / total
      height = Math.min(fill, usual)
    }
    widths.push(...row.map(aspect => floorWidth(aspect * height)))
  }
  return widths
}

/** Row height over share width for a scrolling group: one share wide on average. */
export function scrollRowRatio(aspects: readonly number[]): number | undefined {
  if (aspects.length === 0) {
    return undefined
  }
  return aspects.length / aspects.reduce((sum, aspect) => sum + aspect, 0)
}
