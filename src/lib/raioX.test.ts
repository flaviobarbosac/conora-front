import { describe, expect, it } from 'vitest'
import type { Budget, BudgetLine, Category } from '../api/finance'
import {
  aggregateYearMonths,
  budgetTreeAccounts,
  buildAmountMaps,
  buildRaioXPrevistoBars,
  mergeEntryActuals,
  patrimonyLeafAmounts,
  patrimonyNetWorth,
  patrimonyStockMap,
  sectionHead,
  sectionRealized,
  chartWithAmounts,
  groupAccountsByParent,
  idsWithAmount,
  monthsEndingAt,
  progressPercent,
  progressTone,
  monthBalanceActual,
  branchHasOpenDebt,
  branchHasUnposted,
  debtsForCategoryPopup,
  expenseActualTotal,
  focusSections,
  debtFilterCategoryIds,
  lifeProjectAccountVisibleOnRaioX,
  spendableIncomeBox,
  sumBranch,
  variationPercent,
} from './raioX'

function account(
  partial: Pick<Category, 'id' | 'parentId' | 'name' | 'level'> & Partial<Category>,
): Category {
  return {
    code: null,
    displayNumber: null,
    section: 'Essential',
    isSystem: true,
    isActive: true,
    sortOrder: 0,
    acceptsPosting: partial.level === 'Analytical',
    ...partial,
  }
}

function line(
  categoryId: string,
  plannedAmount: number,
  actualAmount: number,
  isGroup = false,
): BudgetLine {
  return {
    categoryId,
    categoryName: categoryId,
    parentId: null,
    groupName: '',
    section: 'LifeProject',
    level: isGroup ? 'Group' : 'Analytical',
    plannedAmount,
    actualAmount,
    remaining: plannedAmount - actualAmount,
    percent: null,
    status: 'ok',
    isGroup,
  }
}

describe('progressPercent', () => {
  it('returns actual/planned as positive progress', () => {
    expect(progressPercent({ planned: 100, actual: 150 })).toBeCloseTo(150)
    expect(progressPercent({ planned: 100, actual: 0 })).toBeCloseTo(0)
    expect(progressPercent({ planned: 3000, actual: 1500 })).toBeCloseTo(50)
  })

  it('returns null when there is no planned base', () => {
    expect(progressPercent({ planned: 0, actual: 0 })).toBeNull()
    expect(progressPercent({ planned: 0, actual: 10 })).toBeNull()
  })

  it('variationPercent aliases progressPercent', () => {
    expect(variationPercent({ planned: 100, actual: 50 })).toBeCloseTo(50)
  })
})

describe('progressTone', () => {
  it('paints the percent yellow whenever planned is zero', () => {
    expect(progressTone(0, { planned: 0, actual: 0 })).toBe('unbudgeted')
    expect(progressTone(null, { planned: 0, actual: 50 })).toBe('unbudgeted')
  })

  it('paints the percent red above 100', () => {
    expect(progressTone(100.1, { planned: 100, actual: 100.1 })).toBe('over')
  })

  it('paints the percent blue up to 100 when something was posted', () => {
    expect(progressTone(100, { planned: 100, actual: 100 })).toBe('ok')
    expect(progressTone(70, { planned: 100, actual: 70 })).toBe('ok')
    expect(progressTone(80, { planned: 100, actual: 80 })).toBe('ok')
  })

  it('paints the percent gray when there is a plan and no actual', () => {
    expect(progressTone(0, { planned: 100, actual: 0 })).toBe('muted')
  })
})

describe('buildAmountMaps', () => {
  it('uses only analytical lines when present', () => {
    const maps = buildAmountMaps([
      line('group', 3000, 0, true),
      line('leaf', 3000, 0, false),
    ])
    expect(maps.planned.get('group')).toBeUndefined()
    expect(maps.planned.get('leaf')).toBe(3000)
  })

  it('aggregates duplicate analytical ids', () => {
    const maps = buildAmountMaps([line('a', 100, 10), line('a', 50, 5)])
    expect(maps.planned.get('a')).toBe(150)
    expect(maps.actual.get('a')).toBe(15)
  })
})

describe('chartWithAmounts', () => {
  it('drops inactive leaves even when they still have money', () => {
    const root = account({ id: 'root', parentId: null, name: 'Essencial', level: 'Root' })
    const leaf = account({
      id: 'rent',
      parentId: 'root',
      name: 'Aluguel',
      level: 'Analytical',
      isActive: false,
    })
    const idle = account({
      id: 'old',
      parentId: 'root',
      name: 'Antiga',
      level: 'Analytical',
      isActive: false,
    })
    const kept = chartWithAmounts(
      [root, leaf, idle],
      idsWithAmount([new Map([['rent', 800]])]),
    )
    expect(kept.map((item) => item.id)).toEqual([])
  })

  it('drops an inactive leaf from the chart when nothing active is under it', () => {
    const root = account({ id: 'root', parentId: null, name: 'Essencial', level: 'Root' })
    const leaf = account({
      id: 'rent',
      parentId: 'root',
      name: 'Aluguel',
      level: 'Analytical',
      isActive: false,
    })
    const kept = chartWithAmounts([root, leaf], ['rent'], false)
    expect(kept.map((item) => item.id)).toEqual([])
  })

  it('keeps an inactive parent of an active account', () => {
    const root = account({ id: 'root', parentId: null, name: 'Essencial', level: 'Root', isActive: false })
    const live = account({ id: 'rent', parentId: 'root', name: 'Aluguel', level: 'Analytical' })
    const idle = account({
      id: 'old',
      parentId: 'root',
      name: 'Antiga',
      level: 'Analytical',
      isActive: false,
    })
    const kept = chartWithAmounts([root, live, idle], [])
    expect(kept.map((item) => item.id).sort()).toEqual(['rent', 'root'])
  })
})

describe('sumBranch', () => {
  it('rolls leaf amounts to parents without double counting', () => {
    const root = account({ id: 'root', parentId: null, name: 'Projetos', level: 'Root' })
    const group = account({ id: 'short', parentId: 'root', name: 'Curto', level: 'Group' })
    const leaf = account({ id: 'reserve', parentId: 'short', name: 'Reserva', level: 'Analytical' })
    const byParent = groupAccountsByParent([root, group, leaf])
    const planned = new Map([['reserve', 3000]])
    const actual = new Map([['reserve', 0]])

    expect(sumBranch('reserve', byParent, planned, actual)).toEqual({ planned: 3000, actual: 0 })
    expect(sumBranch('short', byParent, planned, actual)).toEqual({ planned: 3000, actual: 0 })
    expect(sumBranch('root', byParent, planned, actual)).toEqual({ planned: 3000, actual: 0 })
  })

  it('sums sibling leaves', () => {
    const root = account({ id: 'root', parentId: null, name: 'Root', level: 'Root' })
    const a = account({ id: 'a', parentId: 'root', name: 'A', level: 'Analytical' })
    const b = account({ id: 'b', parentId: 'root', name: 'B', level: 'Analytical' })
    const byParent = groupAccountsByParent([root, a, b])
    const planned = new Map([
      ['a', 100],
      ['b', 150],
    ])
    const actual = new Map([
      ['a', 40],
      ['b', 10],
    ])

    expect(sumBranch('root', byParent, planned, actual)).toEqual({ planned: 250, actual: 50 })
  })

  it('ignores amounts stored on a synthetic parent when children exist', () => {
    const root = account({ id: 'root', parentId: null, name: 'Root', level: 'Root' })
    const leaf = account({ id: 'rent', parentId: 'root', name: 'Aluguel', level: 'Analytical' })
    const byParent = groupAccountsByParent([root, leaf])
    const planned = new Map([
      ['root', 9999],
      ['rent', 800],
    ])
    const actual = new Map([
      ['root', 5000],
      ['rent', 200],
    ])

    expect(sumBranch('root', byParent, planned, actual)).toEqual({ planned: 800, actual: 200 })
  })
})

describe('patrimonyStockMap', () => {
  it('rolls item amounts up the category tree without a hidden balance', () => {
    const apt = account({ id: 'apt', parentId: 'use', name: 'Apartamento', level: 'Analytical' })
    const car = account({ id: 'car', parentId: 'use', name: 'Automóvel', level: 'Analytical' })
    const use = account({ id: 'use', parentId: 'asset', name: 'Bens de Uso', level: 'Group' })
    const idle = account({ id: 'idle', parentId: 'asset', name: 'Bens de Não Uso', level: 'Group' })
    const asset = account({ id: 'asset', parentId: null, name: 'Ativo', level: 'Root', section: 'Asset' })
    const byParent = groupAccountsByParent([asset, use, idle, apt, car])
    const stock = patrimonyStockMap([
      { categoryId: 'apt', amount: 850000 },
      { categoryId: 'car', amount: 120000 },
    ])

    expect(sumBranch('use', byParent, new Map(), stock)).toEqual({ planned: 0, actual: 970000 })
    expect(sumBranch('idle', byParent, new Map(), stock)).toEqual({ planned: 0, actual: 0 })
    expect(sumBranch('asset', byParent, new Map(), stock)).toEqual({ planned: 0, actual: 970000 })
  })
})

describe('patrimonyLeafAmounts', () => {
  it('keeps the analytical asset id and rolls the stock up, ignoring a same-name liability', () => {
    const asset = account({ id: 'asset', parentId: null, name: 'Ativo', level: 'Root', section: 'Asset' })
    const idle = account({
      id: 'idle',
      parentId: 'asset',
      name: 'Bens de não uso',
      level: 'Group',
      section: 'Asset',
      code: 'ASSET_NONUSE',
    })
    const cdb = account({
      id: 'cdb',
      parentId: 'idle',
      name: 'CDB / RDB',
      level: 'Analytical',
      section: 'Asset',
      code: 'ASSET_CDB',
    })
    const liability = account({ id: 'liab', parentId: null, name: 'Passivo', level: 'Root', section: 'Liability' })
    const twin = account({
      id: 'twin',
      parentId: 'liab',
      name: 'CDB / RDB',
      level: 'Analytical',
      section: 'Liability',
      code: 'LIAB_CDB',
    })
    const accounts = [asset, idle, cdb, liability, twin]
    const byParent = groupAccountsByParent(accounts)
    const stock = patrimonyLeafAmounts(
      [
        {
          categoryId: 'remote-cdb',
          categoryCode: 'ASSET_CDB',
          section: 'Asset',
          amount: 200000,
        },
      ],
      accounts,
    )

    expect(stock.get('cdb')).toBe(200000)
    expect(stock.has('twin')).toBe(false)
    expect(stock.has('idle')).toBe(false)
    expect(sumBranch('idle', byParent, new Map(), stock)).toEqual({ planned: 0, actual: 200000 })
    expect(sumBranch('asset', byParent, new Map(), stock)).toEqual({ planned: 0, actual: 200000 })
    expect(sumBranch('liab', byParent, new Map(), stock)).toEqual({ planned: 0, actual: 0 })
  })
})

describe('sectionRealized', () => {
  it('matches the tree root and ignores planned and diagnosis net', () => {
    const salary = account({ id: 'salary', parentId: 'income', name: 'Salário', level: 'Analytical', section: 'Income' })
    const income = account({ id: 'income', parentId: null, name: 'Renda', level: 'Root', section: 'Income' })
    const inss = account({ id: 'inss', parentId: 'discount', name: 'INSS', level: 'Analytical', section: 'Discount' })
    const discount = account({ id: 'discount', parentId: null, name: 'Desconto', level: 'Root', section: 'Discount' })
    const byParent = groupAccountsByParent([income, salary, discount, inss])
    const actual = new Map([
      ['salary', 10000],
      ['inss', 1500],
    ])

    expect(sectionRealized(byParent, actual, 'Income')).toBe(10000)
    expect(sectionRealized(byParent, actual, 'Discount')).toBe(1500)
    expect(sectionRealized(byParent, actual, 'Income') - sectionRealized(byParent, actual, 'Discount')).toBe(8500)
  })

  it('finds section heads under Orçamento / Despesa masters', () => {
    const budget = account({ id: 'budget', parentId: null, name: 'Orçamento', level: 'Root', section: 'Budget' })
    const expense = account({ id: 'expense', parentId: 'budget', name: 'Despesa', level: 'Group', section: 'Expense' })
    const income = account({ id: 'income', parentId: 'budget', name: 'Renda', level: 'Group', section: 'Income' })
    const salary = account({ id: 'salary', parentId: 'income', name: 'Salário', level: 'Analytical', section: 'Income' })
    const discount = account({
      id: 'discount',
      parentId: 'expense',
      name: 'Descontos',
      level: 'Group',
      section: 'Discount',
    })
    const accounts = [budget, expense, income, salary, discount]
    expect(sectionHead(accounts, 'Income')?.id).toBe('income')
    expect(sectionHead(accounts, 'Discount')?.id).toBe('discount')
    const byParent = groupAccountsByParent(accounts)
    const actual = new Map([['salary', 500]])
    expect(sectionRealized(byParent, actual, 'Income', accounts)).toBe(500)
  })
})

describe('spendableIncomeBox', () => {
  it('subtracts discount from income for planned and actual', () => {
    const budget: Budget = {
      competenceYm: '2026-10',
      mode: 'Detailed',
      totalPlanned: 0,
      totalActual: 0,
      projectedExpense: 0,
      spendableIncome: 9999,
      receivedIncome: 4000,
      monthResult: 0,
      incomeSources: [],
      lines: [],
      sections: [
        {
          section: 'Income',
          name: 'Renda',
          plannedAmount: 5000,
          actualAmount: 4000,
          percentOfSpendable: null,
          lines: [],
        },
        {
          section: 'Discount',
          name: 'Desconto',
          plannedAmount: 500,
          actualAmount: 300,
          percentOfSpendable: null,
          lines: [],
        },
      ],
    }
    expect(spendableIncomeBox(budget)).toEqual({ planned: 4500, actual: 3700 })
  })
})

describe('expenseActualTotal', () => {
  it('sums realized discounts, debts, essentials, life projects and social', () => {
    const budget: Budget = {
      competenceYm: '2026-11',
      mode: 'Detailed',
      totalPlanned: 0,
      totalActual: 0,
      projectedExpense: 0,
      spendableIncome: 0,
      receivedIncome: 4000,
      monthResult: 0,
      incomeSources: [],
      lines: [],
      sections: [
        { section: 'Income', name: 'Renda', plannedAmount: 5000, actualAmount: 4000, percentOfSpendable: null, lines: [] },
        { section: 'Discount', name: 'Descontos', plannedAmount: 500, actualAmount: 300, percentOfSpendable: null, lines: [] },
        { section: 'Debt', name: 'Dívidas', plannedAmount: 80, actualAmount: 40, percentOfSpendable: null, lines: [] },
        { section: 'Essential', name: 'Essencial', plannedAmount: 200, actualAmount: 100, percentOfSpendable: null, lines: [] },
        { section: 'LifeProject', name: 'Projetos', plannedAmount: 50, actualAmount: 20, percentOfSpendable: null, lines: [] },
        { section: 'Social', name: 'Social', plannedAmount: 30, actualAmount: 10, percentOfSpendable: null, lines: [] },
        { section: 'Asset', name: 'Ativo', plannedAmount: 900, actualAmount: 900, percentOfSpendable: null, lines: [] },
      ],
    }
    expect(expenseActualTotal(budget)).toBe(470)
    expect(focusSections('expenses')).toEqual(['Discount', 'Debt', 'Essential', 'LifeProject', 'Social'])
  })
})

describe('mergeEntryActuals', () => {
  it('shows a launch the budget has not counted yet', () => {
    const actual = mergeEntryActuals(new Map([['rent', 0]]), [
      { categoryId: 'rent', type: 'Expense', amount: 80 },
    ])
    expect(actual.get('rent')).toBe(80)
  })

  it('keeps the budget total when it is already higher', () => {
    const actual = mergeEntryActuals(new Map([['rent', 200]]), [
      { categoryId: 'rent', type: 'Expense', amount: 80 },
    ])
    expect(actual.get('rent')).toBe(200)
  })
})

describe('monthsEndingAt', () => {
  it('lists inclusive months ending at the competence', () => {
    expect(monthsEndingAt('2026-10', 1)).toEqual(['2026-10'])
    expect(monthsEndingAt('2026-10', 2)).toEqual(['2026-09', '2026-10'])
    expect(monthsEndingAt('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02'])
  })
})

describe('previsto bars order', () => {
  const codes = [
    'INC_WORK',
    'INC_OTHER',
    'INC_BENEFIT',
    'DISC',
    'ESS_DEBT',
    'ESS',
    'SOC',
    'LIFE',
  ] as const

  it('combines work and other income into the first bar', () => {
    const accounts = codes.map((code) =>
      account({
        id: code,
        parentId: null,
        name: code,
        level: 'Group',
        code,
        section: 'Income',
      }),
    )
    const planned = new Map(codes.map((code) => [code, code === 'INC_WORK' ? 10 : code === 'INC_OTHER' ? 5 : 1]))
    const actual = new Map(codes.map((code) => [code, code === 'INC_WORK' ? 4 : code === 'INC_OTHER' ? 3 : 1]))
    const bars = buildRaioXPrevistoBars(accounts, groupAccountsByParent(accounts), planned, actual)

    expect(bars.map((bar) => bar.code)).toEqual([
      'INC_WORK',
      'INC_BENEFIT',
      'DISC',
      'ESS_DEBT',
      'ESS',
      'SOC',
      'LIFE',
    ])
    expect(bars[0]).toMatchObject({
      name: 'Renda do trabalho e outras receitas',
      planned: 15,
      actual: 7,
    })
  })
})

describe('life project reflections', () => {
  const life = account({
    id: 'life',
    parentId: null,
    name: 'Projetos de vida',
    level: 'Root',
    section: 'LifeProject',
    code: 'LIFE',
  })
  const trip = account({
    id: 'trip',
    parentId: 'life',
    name: 'Viagem',
    level: 'Analytical',
    section: 'LifeProject',
  })

  it('keeps the launch on the budget line and that budget on the Raio-X bar', () => {
    const maps = buildAmountMaps([line('trip', 130, 70)])
    expect(maps.planned.get('trip')).toBe(130)
    expect(maps.actual.get('trip')).toBe(70)

    const bars = buildRaioXPrevistoBars(
      [life, trip],
      groupAccountsByParent([life, trip]),
      maps.planned,
      maps.actual,
    )
    expect(bars.find((bar) => bar.code === 'LIFE')).toMatchObject({ planned: 130, actual: 70 })
  })

  it('puts life-project income and aporte on the Raio-X actual', () => {
    const actual = mergeEntryActuals(new Map([['trip', 0]]), [
      { categoryId: 'trip', type: 'Income', amount: 50 },
      { categoryId: 'trip', type: 'ProjectContribution', amount: 20 },
    ])
    expect(actual.get('trip')).toBe(70)
  })

  it('sums life-project budget and income across November, December and January', () => {
    const maps = aggregateYearMonths(
      [
        {
          year: 2026,
          months: ['2026-11', '2026-12'],
          lines: [
            {
              categoryId: 'trip',
              categoryName: 'Viagem',
              groupName: 'Curto prazo',
              section: 'LifeProject',
              months: [
                { competenceYm: '2026-11', plannedAmount: 130, actualAmount: 70 },
                { competenceYm: '2026-12', plannedAmount: 130, actualAmount: 10 },
              ],
            },
          ],
          totals: [],
        },
        {
          year: 2027,
          months: ['2027-01'],
          lines: [
            {
              categoryId: 'trip',
              categoryName: 'Viagem',
              groupName: 'Curto prazo',
              section: 'LifeProject',
              months: [{ competenceYm: '2027-01', plannedAmount: 130, actualAmount: 15 }],
            },
          ],
          totals: [],
        },
      ],
      ['2026-11', '2026-12', '2027-01'],
    )
    expect(maps.planned.get('trip')).toBe(390)
    expect(maps.actual.get('trip')).toBe(95)
  })
})

describe('patrimony reflections', () => {
  const root = account({ id: 'pat', parentId: null, name: 'Patrimônio', level: 'Root', section: 'Patrimony' })
  const asset = account({ id: 'asset', parentId: 'pat', name: 'Ativo', level: 'Group', section: 'Asset' })
  const car = account({ id: 'car', parentId: 'asset', name: 'Automóvel', level: 'Analytical', section: 'Asset' })
  const idle = account({ id: 'cash', parentId: 'asset', name: 'Dinheiro', level: 'Analytical', section: 'Asset' })
  const liab = account({ id: 'liab', parentId: 'pat', name: 'Passivo', level: 'Group', section: 'Liability' })
  const debt = account({ id: 'debt', parentId: 'liab', name: 'Empréstimo', level: 'Analytical', section: 'Liability' })
  const income = account({ id: 'salary', parentId: null, name: 'Salário', level: 'Analytical', section: 'Income' })
  const chart = [root, asset, car, idle, liab, debt, income]

  it('shows only the patrimony account that has a launch, and keeps the cash-flow account', () => {
    const maps = buildAmountMaps([
      line('car', 0, 80),
      line('salary', 1000, 0),
    ])
    const tree = budgetTreeAccounts(chart, maps.planned, maps.actual)
    expect(tree.map((account) => account.id).sort()).toEqual(['asset', 'car', 'pat', 'salary'])
  })

  it('rolls the patrimony budget line to the Raio-X ativo and passivo cards', () => {
    const maps = buildAmountMaps([
      line('car', 1000, 80),
      line('debt', 200, 30),
    ])
    const byParent = groupAccountsByParent(chart)
    const assetHead = sectionHead(chart, 'Asset')
    const liabilityHead = sectionHead(chart, 'Liability')
    expect(sumBranch(assetHead!.id, byParent, maps.planned, maps.actual)).toEqual({
      planned: 1000,
      actual: 80,
    })
    expect(sumBranch(liabilityHead!.id, byParent, maps.planned, maps.actual)).toEqual({
      planned: 200,
      actual: 30,
    })
    expect(sectionRealized(byParent, maps.actual, 'Asset', chart)).toBe(80)
  })

  it('lowers net worth when a liability is paid and raises it when an asset is received', () => {
    const maps = buildAmountMaps([
      line('car', 1000, 250),
      line('debt', 0, 100),
    ])
    const byParent = groupAccountsByParent(chart)
    const assets = sumBranch(sectionHead(chart, 'Asset')!.id, byParent, maps.planned, maps.actual)
    const liabilities = sumBranch(sectionHead(chart, 'Liability')!.id, byParent, maps.planned, maps.actual)
    expect(patrimonyNetWorth(assets, liabilities)).toEqual({ planned: 1000, actual: 150 })
  })

  it('adds patrimony income and expense to the month actual and ignores transfers', () => {
    const actual = mergeEntryActuals(new Map([['car', 0]]), [
      { categoryId: 'car', type: 'Income', amount: 50 },
      { categoryId: 'car', type: 'Expense', amount: 20 },
      { categoryId: 'car', type: 'Transfer', amount: 999 },
      { categoryId: 'car', type: 'CardPayment', amount: 999 },
    ])
    expect(actual.get('car')).toBe(70)
  })

  it('keeps the life-project total when a patrimony month is aggregated beside it', () => {
    const maps = aggregateYearMonths(
      [
        {
          year: 2026,
          months: ['2026-11'],
          lines: [
            {
              categoryId: 'car',
              categoryName: 'Automóvel',
              groupName: 'Ativo',
              section: 'Asset',
              months: [{ competenceYm: '2026-11', plannedAmount: 0, actualAmount: 50 }],
            },
            {
              categoryId: 'trip',
              categoryName: 'Viagem',
              groupName: 'Curto prazo',
              section: 'LifeProject',
              months: [{ competenceYm: '2026-11', plannedAmount: 130, actualAmount: 70 }],
            },
          ],
          totals: [],
        },
      ],
      ['2026-11'],
    )
    expect(maps.actual.get('car')).toBe(50)
    expect(maps.planned.get('trip')).toBe(130)
    expect(maps.actual.get('trip')).toBe(70)
  })
})

describe('aggregateYearMonths', () => {
  it('sums cells for selected months only', () => {
    const maps = aggregateYearMonths(
      [
        {
          year: 2026,
          months: ['2026-01', '2026-02'],
          lines: [
            {
              categoryId: 'a',
              categoryName: 'A',
              groupName: '',
              section: 'Essential',
              months: [
                { competenceYm: '2026-01', plannedAmount: 100, actualAmount: 40 },
                { competenceYm: '2026-02', plannedAmount: 50, actualAmount: 10 },
              ],
            },
          ],
          totals: [],
        },
      ],
      ['2026-01', '2026-02'],
    )
    expect(maps.planned.get('a')).toBe(150)
    expect(maps.actual.get('a')).toBe(50)
  })

  it('computes saldo do mês without double-counting discounts', () => {
    expect(monthBalanceActual(10_000, 2_000, 500, 1_000, 4_000, 500)).toBe(2_000)
  })

  it('subtracts the debt section from the month balance', () => {
    const withoutDebt = monthBalanceActual(10_000, 0, 0, 0, 4_000, 0)
    const withDebt = monthBalanceActual(10_000, 0, 650, 0, 4_000, 0)
    expect(withoutDebt).toBe(6_000)
    expect(withDebt).toBe(5_350)
    expect(withDebt).toBe(withoutDebt - 650)
  })

  it('hides life-project lines before the first installment and keeps them afterwards', () => {
    expect(
      lifeProjectAccountVisibleOnRaioX('2026-10', 100, 50, [{ contributionStartYm: '2026-12' }]),
    ).toBe(false)
    expect(
      lifeProjectAccountVisibleOnRaioX('2026-11', 0, 0, [{ contributionStartYm: '2026-12' }]),
    ).toBe(false)
    expect(
      lifeProjectAccountVisibleOnRaioX('2026-12', 0, 0, [{ contributionStartYm: '2026-12' }]),
    ).toBe(true)
    expect(
      lifeProjectAccountVisibleOnRaioX('2027-01', 0, 0, [{ contributionStartYm: '2026-12' }]),
    ).toBe(true)
    expect(lifeProjectAccountVisibleOnRaioX('2026-10', 0, 0, [])).toBe(false)
    expect(lifeProjectAccountVisibleOnRaioX('2026-10', 100, 0, [])).toBe(true)
  })

  it('lists only open debts of the selected category in the popup', () => {
    const debts = [
      { categoryId: 'condo', openAmount: 400, paidAt: null },
      { categoryId: 'condo', openAmount: 0, paidAt: '2026-12-01' },
      { categoryId: 'market', openAmount: 200, paidAt: null },
    ]
    expect(debtsForCategoryPopup(debts, 'condo')).toEqual([
      { categoryId: 'condo', openAmount: 400, paidAt: null },
    ])
    expect(debtsForCategoryPopup(debts, 'market')).toHaveLength(1)
    expect(debtsForCategoryPopup(debts, 'other')).toEqual([])
  })

  it('keeps a debt category and its parent when the debt filter is on', () => {
    const byParent = new Map<string | null, { id: string }[]>([
      [null, [{ id: 'root' }]],
      ['root', [{ id: 'condo' }, { id: 'market' }]],
    ])
    const openDebtIds = new Set(['condo'])
    expect(branchHasOpenDebt('condo', byParent, openDebtIds)).toBe(true)
    expect(branchHasOpenDebt('root', byParent, openDebtIds)).toBe(true)
    expect(branchHasOpenDebt('market', byParent, openDebtIds)).toBe(false)
  })

  it('keeps this month debt, passivo and unposted, and drops other months', () => {
    const accounts = [
      { id: 'fin', parentId: 'passivo', level: 'Analytical', section: 'Liability' },
      { id: 'market', parentId: 'ess', level: 'Analytical', section: 'Essential' },
      { id: 'rent', parentId: 'ess', level: 'Analytical', section: 'Essential' },
    ]
    const ids = debtFilterCategoryIds({
      accounts,
      debts: [
        { categoryId: 'rent', competenceYm: '2026-10', openAmount: 400 },
        { categoryId: 'market', competenceYm: '2026-11', openAmount: 200 },
        { categoryId: 'market', competenceYm: '2026-12', openAmount: 200 },
      ],
      months: ['2026-10'],
      planned: new Map([
        ['market', 80],
        ['rent', 400],
      ]),
      actual: new Map([['rent', 100]]),
      hasEntries: (id) => id === 'rent',
      liabilities: [{ categoryId: 'fin', amount: 17800 }],
    })
    expect([...ids].sort()).toEqual(['fin', 'market', 'rent'])
    const later = debtFilterCategoryIds({
      accounts,
      debts: [{ categoryId: 'market', competenceYm: '2026-12', openAmount: 200 }],
      months: ['2026-10'],
      planned: new Map(),
      actual: new Map(),
      hasEntries: () => false,
      liabilities: [],
    })
    expect(later.has('market')).toBe(false)
  })

  it('marks a planned category without entries as unposted', () => {
    const byParent = new Map<string | null, { id: string }[]>([
      [null, [{ id: 'root' }]],
      ['root', [{ id: 'condo' }]],
    ])
    const planned = new Map([['condo', 650]])
    const hasEntries = (id: string) => id === 'other'
    expect(branchHasUnposted('condo', byParent, planned, hasEntries)).toBe(true)
    expect(branchHasUnposted('root', byParent, planned, hasEntries)).toBe(true)
    expect(branchHasUnposted('condo', byParent, planned, () => true)).toBe(false)
  })
})
