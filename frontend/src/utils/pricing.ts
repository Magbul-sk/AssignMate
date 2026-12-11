/**
 * Internal pricing rule: estimated price = weightage + a fixed additional amount.
 * Only the resulting estimate is shown to students (it is negotiable); the formula is not displayed.
 * The backend recalculates the price; this is for instant display only.
 */
export const ADDITIONAL_AMOUNT = 25
export const MIN_WEIGHTAGE = 1
export const MAX_WEIGHTAGE = 100

export function parseWeightage(value: string | number): number | null {
  const n = typeof value === 'number' ? value : Number(String(value).trim())
  if (String(value).trim() === '' || !Number.isInteger(n)) return null
  if (n < MIN_WEIGHTAGE || n > MAX_WEIGHTAGE) return null
  return n
}

export function calculateEstimatedPrice(weightage: string | number): number | null {
  const w = parseWeightage(weightage)
  return w === null ? null : w + ADDITIONAL_AMOUNT
}

export interface CurrencyInfo {
  currency_symbol: string | null
  currency_code: string | null
}

export function formatPrice(amount: number, currency?: CurrencyInfo | null): string {
  if (currency?.currency_symbol) return `${currency.currency_symbol}${amount}`
  if (currency?.currency_code) return `${amount} ${currency.currency_code}`
  return String(amount)
}
