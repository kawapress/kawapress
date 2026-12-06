import { describe, expect, it } from 'vitest'
import { imageGroupColumnCount, justifyImageRows, scrollRowRatio } from './image-group-layout'

const box = { width: 700, gap: 12, minWidth: 160, columns: 2 }

describe('image group layout', () => {
  it('drops columns when they would get narrower than the minimum', () => {
    expect(imageGroupColumnCount({ ...box, columns: 3 })).toBe(3)
    expect(imageGroupColumnCount({ ...box, columns: 6 })).toBe(4)
    expect(imageGroupColumnCount({ ...box, width: 300, columns: 3 })).toBe(1)
  })

  it('gives every image in a row one height and fills the row', () => {
    const aspects = [1.5, 1.6, 1, 2]
    const widths = justifyImageRows(aspects, box)

    for (const row of [[0, 1], [2, 3]]) {
      const heights = row.map(index => widths[index]! / aspects[index]!)
      expect(heights[0]).toBeCloseTo(heights[1]!, 0)
      const used = row.reduce((sum, index) => sum + widths[index]!, 0) + box.gap
      expect(used).toBeLessThanOrEqual(box.width)
      expect(used).toBeGreaterThan(box.width - 1)
    }
  })

  it('keeps a short last row at the height of the full rows', () => {
    const widths = justifyImageRows([1.5, 1.5, 1.5], box)

    expect(widths[2]).toBeCloseTo(widths[0]!, 0)
  })

  it('does not stretch a lone short row beyond one share per image', () => {
    const widths = justifyImageRows([1.5], { ...box, columns: 3 })

    expect(widths[0]).toBeCloseTo((700 - 2 * 12) / 3, 0)
  })

  it('sizes a scrolling row so the images average one share wide', () => {
    expect(scrollRowRatio([])).toBeUndefined()
    expect(scrollRowRatio([1, 2])).toBeCloseTo(2 / 3)
  })
})
