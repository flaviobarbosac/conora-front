import { describe, expect, it } from 'vitest'
import { fitWithin, isShrinkableImage, RECEIPT_MAX_EDGE } from './receiptImage'

describe('receipt photo size', () => {
  it('reduces a phone photo to the reading limit and keeps its shape', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: RECEIPT_MAX_EDGE, height: 2304 })
    expect(fitWithin(3000, 4000)).toEqual({ width: 2304, height: RECEIPT_MAX_EDGE })
  })

  it('never enlarges a small photo', () => {
    expect(fitWithin(1080, 1920)).toEqual({ width: 1080, height: 1920 })
    expect(fitWithin(RECEIPT_MAX_EDGE, 800)).toEqual({ width: RECEIPT_MAX_EDGE, height: 800 })
  })

  it('keeps a long receipt wide enough to read instead of squeezing it', () => {
    // 1500x9000 would become 512 px wide under the plain limit.
    expect(fitWithin(1500, 9000)).toEqual({ width: 1100, height: 6600 })
    expect(fitWithin(9000, 1500)).toEqual({ width: 6600, height: 1100 })
    // Already narrower than the floor: left alone.
    expect(fitWithin(900, 5000)).toEqual({ width: 900, height: 5000 })
  })

  it('shrinks photos, including iPhone HEIC, and leaves PDFs alone', () => {
    expect(isShrinkableImage('image/jpeg')).toBe(true)
    expect(isShrinkableImage('image/HEIC')).toBe(true)
    expect(isShrinkableImage('application/pdf')).toBe(false)
    expect(isShrinkableImage('image/svg+xml')).toBe(false)
  })
})
