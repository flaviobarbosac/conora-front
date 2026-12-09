import { describe, expect, it } from 'vitest'
import type { BudgetLine } from '../api/finance'
import { buildSpendingTicker, compareDisplayNumbers, formatTickerPercent, shortCategoryLabel } from './spendingTicker'

function line(
  partial: Pick<BudgetLine, 'categoryId' | 'categoryName' | 'section' | 'percent'> &
    Partial<BudgetLine>,
): BudgetLine {
  return {
    parentId: null,
    groupName: '',
    level: 'Analytical',
    plannedAmount: 100,
    actualAmount: 80,
    remaining: 20,
    status: 'Attention',
    isGroup: false,
    ...partial,
  }
}

describe('shortCategoryLabel', () => {
  it('keeps a short name', () => {
    expect(shortCategoryLabel('Mercado')).toBe('Mercado')
  })

  it('cuts a long name on a word', () => {
    expect(shortCategoryLabel('Alimentação fora de casa')).toBe('Alimentação fora…')
  })
})

describe('compareDisplayNumbers', () => {
  it('orders 1, 1.1, 1.1.1, 1.1.2, 1.2, 2', () => {
    const numbers = ['1.1.2', '2', '1', '1.2', '1.1', '1.1.1', '10']
    numbers.sort(compareDisplayNumbers)
    expect(numbers).toEqual(['1', '1.1', '1.1.1', '1.1.2', '1.2', '2', '10'])
  })
})

describe('buildSpendingTicker', () => {
  it('uses green below 70, yellow from 70 to 100 and red above 100', () => {
    const items = buildSpendingTicker([
      line({ categoryId: 'ok', categoryName: 'Transporte', section: 'Essential', percent: 69.4 }),
      line({ categoryId: 'warn', categoryName: 'Mercado', section: 'Essential', percent: 82.4 }),
      line({ categoryId: 'limit', categoryName: 'Lazer', section: 'Social', percent: 100 }),
      line({ categoryId: 'over', categoryName: 'Delivery', section: 'Social', percent: 124.6 }),
      line({ categoryId: 'income', categoryName: 'Salário', section: 'Income', percent: 140 }),
      line({
        categoryId: 'group',
        categoryName: 'Essencial',
        section: 'Essential',
        percent: 90,
        isGroup: true,
      }),
    ])

    expect(items.map((item) => [item.categoryId, item.percent, item.tone])).toEqual([
      ['over', 124.6, 'over'],
      ['limit', 100, 'warn'],
      ['warn', 82.4, 'warn'],
      ['ok', 69.4, 'inside'],
    ])
    expect(items.map((item) => formatTickerPercent(item.percent))).toEqual([
      '124,60',
      '100,00',
      '82,40',
      '69,40',
    ])
  })

  it('keeps five categories above zero and below 70', () => {
    const items = buildSpendingTicker([
      line({ categoryId: 'a', categoryName: 'Água', section: 'Essential', percent: 10 }),
      line({ categoryId: 'b', categoryName: 'Luz', section: 'Essential', percent: 20 }),
      line({ categoryId: 'c', categoryName: 'Gás', section: 'Essential', percent: 30 }),
      line({ categoryId: 'd', categoryName: 'Net', section: 'Essential', percent: 40 }),
      line({ categoryId: 'e', categoryName: 'Fone', section: 'Essential', percent: 50 }),
      line({ categoryId: 'f', categoryName: 'Taxi', section: 'Essential', percent: 60 }),
      line({ categoryId: 'g', categoryName: 'Mercado', section: 'Essential', percent: 90 }),
      line({ categoryId: 'h', categoryName: 'Lazer', section: 'Social', percent: 130 }),
      line({
        categoryId: 'idle',
        categoryName: 'Vazio',
        section: 'Essential',
        percent: 0,
        actualAmount: 0,
      }),
    ])

    expect(items.map((item) => [item.categoryId, item.tone])).toEqual([
      ['h', 'over'],
      ['g', 'warn'],
      ['a', 'inside'],
      ['b', 'inside'],
      ['c', 'inside'],
      ['d', 'inside'],
      ['e', 'inside'],
    ])
  })

  it('sorts the same rows by display number without changing colors', () => {
    const items = buildSpendingTicker(
      [
        line({ categoryId: 'over', categoryName: 'Delivery', section: 'Social', percent: 124.6 }),
        line({ categoryId: 'warn', categoryName: 'Mercado', section: 'Essential', percent: 82.4 }),
        line({ categoryId: 'inside', categoryName: 'Transporte', section: 'Essential', percent: 40 }),
      ],
      new Map([
        ['over', '1.1.2'],
        ['inside', '1'],
        ['warn', '1.1'],
      ]),
    )

    expect(items.map((item) => [item.categoryId, item.tone, item.percent])).toEqual([
      ['inside', 'inside', 40],
      ['warn', 'warn', 82.4],
      ['over', 'over', 124.6],
    ])
  })
})
