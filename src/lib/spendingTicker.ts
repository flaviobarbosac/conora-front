import type { BudgetLine } from '../api/finance'
import { EXPENSE_SECTIONS } from './categoryOrder'

/** Yellow from here through 100. Green is above 0 and below this. Red is strictly above 100. */
export const SPENDING_TICKER_WARN_PERCENT = 70

/** Green slots: categories with spend above 0 and below the yellow band. */
export const SPENDING_TICKER_INSIDE_LIMIT = 5

const NAME_MAX = 18

export type SpendingTickerTone = 'inside' | 'warn' | 'over'

export type SpendingTickerItem = {
  categoryId: string
  name: string
  shortName: string
  /** Percent with two decimal places, before display formatting. */
  percent: number
  tone: SpendingTickerTone
}

/** 12.344 → "12,34". */
export function formatTickerPercent(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2).replace('.', ',')
}

export function shortCategoryLabel(name: string): string {
  const trimmed = name.replace(/\s+/g, ' ').trim()
  if (trimmed.length <= NAME_MAX) {
    return trimmed
  }
  const slice = trimmed.slice(0, NAME_MAX)
  const space = slice.lastIndexOf(' ')
  const base = space >= 8 ? slice.slice(0, space) : slice
  return `${base.trimEnd()}…`
}

function toItem(line: BudgetLine, tone: SpendingTickerTone): SpendingTickerItem {
  const name = line.categoryName.trim()
  return {
    categoryId: line.categoryId!,
    name,
    shortName: shortCategoryLabel(name),
    percent: line.percent ?? 0,
    tone,
  }
}

function byName(a: SpendingTickerItem, b: SpendingTickerItem): number {
  return a.name.localeCompare(b.name, 'pt-BR')
}

/** Chart order: 1, then 1.1, then 1.1.1, then 1.2, then 2. Missing numbers go last. */
export function compareDisplayNumbers(a: string | null | undefined, b: string | null | undefined): number {
  const left = a?.trim() ?? ''
  const right = b?.trim() ?? ''
  if (!left && !right) return 0
  if (!left) return 1
  if (!right) return -1
  const leftParts = left.split('.')
  const rightParts = right.split('.')
  const length = Math.max(leftParts.length, rightParts.length)
  for (let index = 0; index < length; index += 1) {
    if (leftParts[index] === undefined) return -1
    if (rightParts[index] === undefined) return 1
    const leftValue = Number(leftParts[index])
    const rightValue = Number(rightParts[index])
    if (leftValue !== rightValue) return leftValue - rightValue
  }
  return 0
}

/**
 * Expense categories on the tape.
 * Red above 100. Yellow from 70 through 100.
 * Green: up to 5 categories above 0 and below 70, the lowest percents first.
 * Groups and income stay out.
 */
export function buildSpendingTicker(
  lines: BudgetLine[],
  displayNumbers?: ReadonlyMap<string, string | null>,
): SpendingTickerItem[] {
  const over: SpendingTickerItem[] = []
  const warn: SpendingTickerItem[] = []
  const inside: SpendingTickerItem[] = []
  for (const line of lines) {
    if (line.isGroup || !line.categoryId || line.percent == null) {
      continue
    }
    if (!EXPENSE_SECTIONS.includes(line.section) || !line.categoryName.trim()) {
      continue
    }
    if (line.percent > 100) {
      over.push(toItem(line, 'over'))
    } else if (line.percent >= SPENDING_TICKER_WARN_PERCENT) {
      warn.push(toItem(line, 'warn'))
    } else if (line.percent > 0) {
      inside.push(toItem(line, 'inside'))
    }
  }

  over.sort((a, b) => b.percent - a.percent || byName(a, b))
  warn.sort((a, b) => b.percent - a.percent || byName(a, b))
  inside.sort((a, b) => a.percent - b.percent || byName(a, b))
  const items = [...over, ...warn, ...inside.slice(0, SPENDING_TICKER_INSIDE_LIMIT)]
  if (!displayNumbers || displayNumbers.size === 0) {
    return items
  }
  items.sort(
    (a, b) =>
      compareDisplayNumbers(displayNumbers.get(a.categoryId), displayNumbers.get(b.categoryId)) ||
      byName(a, b),
  )
  return items
}
