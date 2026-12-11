import { describe, expect, it } from 'vitest'
import { ADDITIONAL_AMOUNT, calculateEstimatedPrice, formatPrice, parseWeightage } from './pricing'

describe('pricing', () => {
  it.each([
    [10, 35],
    [20, 45],
    [40, 65],
    [60, 85],
    [80, 105],
    [100, 125],
  ])('weightage %i + 25 = %i', (weightage, expected) => {
    expect(calculateEstimatedPrice(weightage)).toBe(expected)
    expect(calculateEstimatedPrice(String(weightage))).toBe(expected)
  })

  it('adds a fixed 25, not 25%', () => {
    expect(ADDITIONAL_AMOUNT).toBe(25)
    expect(calculateEstimatedPrice(40)).toBe(65)
    expect(calculateEstimatedPrice(40)).not.toBe(50)
  })

  it.each(['', '0', '101', '40.5', 'abc', '-3'])('rejects invalid weightage %j', (value) => {
    expect(parseWeightage(value)).toBeNull()
    expect(calculateEstimatedPrice(value)).toBeNull()
  })

  it('formats with symbol, code or neither', () => {
    expect(formatPrice(65, { currency_symbol: '£', currency_code: 'GBP' })).toBe('£65')
    expect(formatPrice(65, { currency_symbol: null, currency_code: 'GBP' })).toBe('65 GBP')
    expect(formatPrice(65, null)).toBe('65')
  })
})
