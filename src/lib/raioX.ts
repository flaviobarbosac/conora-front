import type { Budget, BudgetLine, BudgetYear, Category, CategorySection, PatrimonySummary } from '../api/finance'
import { CASH_FLOW_SECTIONS, EXPENSE_SECTIONS, PATRIMONY_SECTIONS, isCashFlowSection } from './categoryOrder'
import { monthsInclusive, shiftCompetence } from './format'

export type RaioXTotals = { planned: number; actual: number }

export type ProgressTone = 'ok' | 'over' | 'muted' | 'unbudgeted'

/**
 * Level-3 cash-flow groups shown on Raio-X Previsto × realizado.
 * Codes match SystemCategories; names are resolved from the live chart.
 */
export const RAIOX_PREVISTO_CATEGORY_CODES = [
  'INC_WORK',
  'INC_OTHER',
  'INC_BENEFIT',
  'DISC',
  'ESS_DEBT',
  'ESS',
  'SOC',
  'LIFE',
] as const

const RAIOX_PREVISTO_NAME_FALLBACKS: Record<(typeof RAIOX_PREVISTO_CATEGORY_CODES)[number], string[]> = {
  DISC: ['descontos sobre renda'],
  ESS_DEBT: ['dívidas e despesas financeiras'],
  ESS: ['essencial'],
  LIFE: ['projetos de vida', 'projeto de vida'],
  SOC: ['social'],
  INC_BENEFIT: ['benefícios recebidos'],
  INC_OTHER: ['outras receitas'],
  INC_WORK: ['renda do trabalho', 'renda e trabalho'],
}

export type RaioXPrevistoBar = {
  categoryId: string
  code: string
  name: string
  section: CategorySection
  planned: number
  actual: number
  progressPct: number
}

/** Bars for Previsto × realizado: the 8 level-3 groups only (no children). */
export function buildRaioXPrevistoBars(
  accounts: Category[],
  byParent: Map<string | null, Category[]>,
  planned: Map<string, number>,
  actual: Map<string, number>,
): RaioXPrevistoBar[] {
  const byCode = new Map<string, Category>()
  const byName = new Map<string, Category>()
  for (const account of accounts) {
    if (account.code) {
      byCode.set(account.code, account)
    }
    byName.set(account.name.trim().toLowerCase(), account)
  }

  const bars: RaioXPrevistoBar[] = []
  for (const code of RAIOX_PREVISTO_CATEGORY_CODES) {
    let account = byCode.get(code)
    if (!account) {
      for (const name of RAIOX_PREVISTO_NAME_FALLBACKS[code]) {
        account = byName.get(name)
        if (account) break
      }
    }
    if (!account) continue

    const totals = sumBranch(account.id, byParent, planned, actual)
    const plannedAbs = Math.abs(totals.planned)
    const actualAbs = Math.abs(totals.actual)
    const percent = progressPercent({ planned: plannedAbs, actual: actualAbs })
    bars.push({
      categoryId: account.id,
      code,
      name: account.name,
      section: account.section,
      planned: plannedAbs,
      actual: actualAbs,
      progressPct: percent === null ? 0 : Math.min(100, percent),
    })
  }
  return mergeIncomeBars(bars)
}

const MERGED_INCOME_NAME = 'Renda do trabalho e outras receitas'

function mergeIncomeBars(bars: RaioXPrevistoBar[]): RaioXPrevistoBar[] {
  const other = bars.find((bar) => bar.code === 'INC_OTHER')
  const work = bars.find((bar) => bar.code === 'INC_WORK')
  if (!other || !work) return bars

  const planned = other.planned + work.planned
  const actual = other.actual + work.actual
  const percent = progressPercent({ planned, actual })
  const merged: RaioXPrevistoBar = {
    categoryId: work.categoryId,
    code: work.code,
    name: MERGED_INCOME_NAME,
    section: work.section,
    planned,
    actual,
    progressPct: percent === null ? 0 : Math.min(100, percent),
  }
  return [merged, ...bars.filter((bar) => bar.code !== 'INC_OTHER' && bar.code !== 'INC_WORK')]
}

/**
 * Rolls up planned/actual from analytical leaves through the category tree.
 * Parents are synthetic: any amount stored on the parent itself is ignored when
 * children exist; only leaf values (and their rollups) count.
 */
export function sumBranch(
  accountId: string,
  byParent: Map<string | null, Category[]>,
  planned: Map<string, number>,
  actual: Map<string, number>,
): RaioXTotals {
  const children = byParent.get(accountId) ?? []
  if (children.length === 0) {
    return {
      planned: Math.abs(planned.get(accountId) ?? 0),
      actual: Math.abs(actual.get(accountId) ?? 0),
    }
  }

  let plannedTotal = 0
  let actualTotal = 0
  for (const child of children) {
    const childTotals = sumBranch(child.id, byParent, planned, actual)
    plannedTotal += childTotals.planned
    actualTotal += childTotals.actual
  }
  return { planned: plannedTotal, actual: actualTotal }
}

/**
 * Progress as percent of planned (always ≥ 0 when defined).
 * planned ≤ 0 → null (no budget base); otherwise actual/planned×100.
 */
export function progressPercent(totals: RaioXTotals): number | null {
  const planned = Math.abs(totals.planned)
  const actual = Math.abs(totals.actual)
  if (planned <= 0) {
    return null
  }
  return (actual / planned) * 100
}

/** @deprecated Use progressPercent — kept as alias for call sites during migration. */
export function variationPercent(totals: RaioXTotals): number | null {
  return progressPercent(totals)
}

/**
 * Percent color, in order:
 * yellow when planned is zero, with or without actual,
 * gray when there is a plan and nothing was posted,
 * red when the percent is above 100,
 * blue up to 100.
 */
export function progressTone(percent: number | null, totals?: RaioXTotals): ProgressTone {
  if (totals) {
    const planned = Math.abs(totals.planned)
    const actual = Math.abs(totals.actual)
    if (planned <= 0.001) {
      return 'unbudgeted'
    }
    if (actual <= 0.001) {
      return 'muted'
    }
  } else if (percent === null) {
    return 'unbudgeted'
  }
  return percent !== null && percent > 100 ? 'over' : 'ok'
}

/** Prefer analytical lines so group rows are not double-counted. */
export function buildAmountMaps(lines: BudgetLine[]): {
  planned: Map<string, number>
  actual: Map<string, number>
} {
  const plannedMap = new Map<string, number>()
  const actualMap = new Map<string, number>()
  const analytical = lines.filter((line) => line.categoryId && !line.isGroup)
  const source = analytical.length > 0 ? analytical : lines.filter((line) => line.categoryId)

  for (const line of source) {
    const id = line.categoryId!
    plannedMap.set(id, (plannedMap.get(id) ?? 0) + Math.abs(line.plannedAmount))
    actualMap.set(id, (actualMap.get(id) ?? 0) + Math.abs(line.actualAmount))
  }
  return { planned: plannedMap, actual: actualMap }
}

const LAUNCH_ACTUAL_TYPES = new Set(['Income', 'Expense', 'Contribution', 'ProjectContribution'])

/**
 * Puts launch amounts on the analytical category.
 * Synthetic rows sum those leaves through the category tree.
 * Keeps the higher of budget and launches so the same amount is not added twice.
 */
export function mergeEntryActuals(
  actual: Map<string, number>,
  entries: { categoryId: string | null; type: string; amount: number }[],
): Map<string, number> {
  const fromEntries = new Map<string, number>()
  for (const entry of entries) {
    if (!entry.categoryId || !LAUNCH_ACTUAL_TYPES.has(entry.type)) {
      continue
    }
    fromEntries.set(
      entry.categoryId,
      (fromEntries.get(entry.categoryId) ?? 0) + Math.abs(entry.amount),
    )
  }

  const next = new Map(actual)
  for (const [id, amount] of fromEntries) {
    if (amount > (next.get(id) ?? 0)) {
      next.set(id, amount)
    }
  }
  return next
}

/**
 * Active analytical accounts stay, with their parents (parents may be inactive).
 * Inactive leaves leave listing screens. Empty active roots with no live leaf drop out.
 * keepInactiveWithAmount is unused and kept for call-site compatibility.
 */
export function chartWithAmounts(
  accounts: Category[],
  amountIds: Iterable<string>,
  keepInactiveWithAmount = false,
): Category[] {
  void amountIds
  void keepInactiveWithAmount
  const byId = new Map(accounts.map((account) => [account.id, account]))
  const keep = new Set<string>()
  for (const account of accounts) {
    if (!account.isActive || account.level !== 'Analytical') {
      continue
    }
    let current: Category | undefined = account
    while (current) {
      keep.add(current.id)
      current = current.parentId ? byId.get(current.parentId) : undefined
    }
  }
  return accounts.filter((account) => keep.has(account.id))
}

const BUDGET_PAGE_SECTIONS: CategorySection[] = [
  ...CASH_FLOW_SECTIONS,
  'Patrimony',
  ...PATRIMONY_SECTIONS,
]

/**
 * Cash-flow accounts stay on the budget tree.
 * A patrimony account appears only when the month has previsto or realizado,
 * together with its parents, so the launch is visible without listing every asset.
 */
export function budgetTreeAccounts(
  categories: Category[],
  planned: Map<string, number>,
  actual: Map<string, number>,
): Category[] {
  const eligible = categories.filter((account) => BUDGET_PAGE_SECTIONS.includes(account.section))
  const cash = chartWithAmounts(
    eligible.filter((account) => isCashFlowSection(account.section)),
    idsWithAmount([planned, actual]),
  )
  const amountIds = new Set(idsWithAmount([planned, actual]))
  const byId = new Map(eligible.map((account) => [account.id, account]))
  const keep = new Set<string>()
  for (const account of eligible) {
    if (isCashFlowSection(account.section) || account.level !== 'Analytical' || !amountIds.has(account.id)) {
      continue
    }
    let current: Category | undefined = account
    while (current && !isCashFlowSection(current.section)) {
      keep.add(current.id)
      current = current.parentId ? byId.get(current.parentId) : undefined
    }
  }
  return [...cash, ...eligible.filter((account) => keep.has(account.id))]
}

export function idsWithAmount(maps: Map<string, number>[]): string[] {
  const ids: string[] = []
  for (const map of maps) {
    for (const [id, amount] of map) {
      if (Math.abs(amount) > 0.001) {
        ids.push(id)
      }
    }
  }
  return ids
}

export function groupAccountsByParent(accounts: Category[]): Map<string | null, Category[]> {
  const map = new Map<string | null, Category[]>()
  for (const account of accounts) {
    const bucket = map.get(account.parentId) ?? []
    bucket.push(account)
    map.set(account.parentId, bucket)
  }
  return map
}

export function sectionPlannedActual(
  budget: Budget,
  section: CategorySection,
): RaioXTotals {
  const block = budget.sections.find((item) => item.section === section)
  if (block) {
    return { planned: Math.abs(block.plannedAmount), actual: Math.abs(block.actualAmount) }
  }
  const lines = budget.lines.filter((line) => line.section === section && !line.isGroup)
  return {
    planned: lines.reduce((sum, line) => sum + Math.abs(line.plannedAmount), 0),
    actual: lines.reduce((sum, line) => sum + Math.abs(line.actualAmount), 0),
  }
}

export function incomePlanned(budget: Budget): number {
  const fromSection = sectionPlannedActual(budget, 'Income').planned
  return fromSection > 0 ? fromSection : Math.abs(budget.spendableIncome)
}

export function discountTotals(budget: Budget): RaioXTotals {
  return sectionPlannedActual(budget, 'Discount')
}

/** Realizado das seções de despesa: descontos, dívidas, essencial, projetos e social. */
export function expenseActualTotal(budget: Budget): number {
  return EXPENSE_SECTIONS.reduce(
    (sum, section) => sum + sectionPlannedActual(budget, section).actual,
    0,
  )
}

/** Renda gastável = saldo inicial + renda − descontos (may be negative). */
export function spendableIncomeBox(budget: Budget): { planned: number; actual: number } {
  const incomePlannedValue = incomePlanned(budget)
  const incomeActual = Math.abs(budget.receivedIncome)
  const discount = discountTotals(budget)
  const opening = budget.openingBalance ?? 0
  return {
    planned: Math.max(0, incomePlannedValue - discount.planned),
    actual: opening + incomeActual - discount.actual,
  }
}

/**
 * Saldo do mês = saldo inicial + renda − descontos − dívidas − projetos − essencial − social.
 * Equals Saldo inicial + Renda − Total de despesas on the Raio-X hero.
 */
export function monthBalanceActual(
  incomeActual: number,
  discountActual: number,
  debtActual: number,
  lifeActual: number,
  essentialActual: number,
  socialActual: number,
  openingBalance = 0,
): number {
  return openingBalance + incomeActual - discountActual - debtActual - lifeActual - essentialActual - socialActual
}

export function monthsEndingAt(endYm: string, count: number): string[] {
  if (count <= 1) {
    return [endYm]
  }
  const start = shiftCompetence(endYm, -(count - 1))
  return monthsInclusive(start, endYm)
}

/** Aggregate planned/actual maps across months from one or two BudgetYear payloads. */
export function aggregateYearMonths(
  years: BudgetYear[],
  monthList: string[],
): { planned: Map<string, number>; actual: Map<string, number> } {
  const planned = new Map<string, number>()
  const actual = new Map<string, number>()
  const wanted = new Set(monthList)

  for (const year of years) {
    for (const line of year.lines) {
      if (!line.categoryId) {
        continue
      }
      for (const cell of line.months) {
        if (!wanted.has(cell.competenceYm)) {
          continue
        }
        planned.set(
          line.categoryId,
          (planned.get(line.categoryId) ?? 0) + Math.abs(cell.plannedAmount),
        )
        actual.set(
          line.categoryId,
          (actual.get(line.categoryId) ?? 0) + Math.abs(cell.actualAmount),
        )
      }
    }
  }
  return { planned, actual }
}

export function yearsNeededForMonths(monthList: string[]): number[] {
  const years = new Set(monthList.map((ym) => Number(ym.slice(0, 4))))
  return [...years].sort((a, b) => a - b)
}

export type RaioXFocus = 'income' | 'discount' | 'expenses' | 'spendable' | 'life' | 'patrimony' | null

export function focusSections(focus: RaioXFocus): CategorySection[] {
  switch (focus) {
    case 'income':
      return ['Income']
    case 'discount':
      return ['Discount']
    case 'expenses':
      return [...EXPENSE_SECTIONS]
    case 'spendable':
      return ['Income', 'Expense']
    case 'life':
      return ['LifeProject']
    case 'patrimony':
      return ['Asset', 'Liability', 'Patrimony']
    default:
      return []
  }
}

export function isBudgetEditableSection(section: CategorySection): boolean {
  return isCashFlowSection(section)
}

/** Head account of a posting section (Renda, Descontos…), not nested under the same section. */
export function sectionHead(
  accounts: Category[],
  section: CategorySection,
): Category | undefined {
  return accounts.find((account) => {
    if (account.section !== section || account.level === 'Analytical') {
      return false
    }
    const parent = accounts.find((item) => item.id === account.parentId)
    return !parent || parent.section !== section
  })
}

/** Realized total of a section, same rollup the Raio-X tree shows on the head row. */
export function sectionRealized(
  byParent: Map<string | null, Category[]>,
  actual: Map<string, number>,
  section: CategorySection,
  accounts?: Category[],
): number {
  const planned = new Map<string, number>()
  if (accounts) {
    const head = sectionHead(accounts, section)
    return head ? sumBranch(head.id, byParent, planned, actual).actual : 0
  }
  const roots = (byParent.get(null) ?? []).filter(
    (account) => account.level === 'Root' && account.section === section,
  )
  return roots.reduce((sum, root) => sum + sumBranch(root.id, byParent, planned, actual).actual, 0)
}

/**
 * Viewer's own analytical category keeps its id.
 * A peer line folds onto the local leaf only when code, level and section all match.
 * Display name is never a key.
 */
export function resolvePatrimonyLeafId(
  item: { categoryId: string; categoryCode?: string | null; section: CategorySection },
  accounts: Category[],
): string | null {
  const direct = accounts.find((account) => account.id === item.categoryId)
  if (direct?.level === 'Analytical') {
    return direct.id
  }

  const code = item.categoryCode ?? direct?.code ?? null
  const section = direct?.section ?? item.section
  if (!code) {
    return null
  }

  const local = accounts.find(
    (account) =>
      account.level === 'Analytical' && account.code === code && account.section === section,
  )
  return local?.id ?? null
}

/** Net worth is assets minus liabilities. Asset entries raise it; liability payments raise the liability side and therefore lower it. */
export function patrimonyNetWorth(assets: RaioXTotals, liabilities: RaioXTotals): RaioXTotals {
  return {
    planned: assets.planned - liabilities.planned,
    actual: assets.actual - liabilities.actual,
  }
}

/** Stock on the analytical leaf only. Synthetic parents pick it up through sumBranch. */
export function patrimonyLeafAmounts(
  items: { categoryId: string; categoryCode?: string | null; section: CategorySection; amount: number }[],
  accounts: Category[],
): Map<string, number> {
  const actual = new Map<string, number>()
  for (const item of items) {
    const id = resolvePatrimonyLeafId(item, accounts)
    if (!id) {
      continue
    }
    actual.set(id, (actual.get(id) ?? 0) + Math.abs(item.amount))
  }
  return actual
}

/** Item amounts keyed by category. Groups roll up with sumBranch. */
export function patrimonyStockMap(items: { categoryId: string; amount: number }[]): Map<string, number> {
  const actual = new Map<string, number>()
  for (const item of items) {
    actual.set(item.categoryId, (actual.get(item.categoryId) ?? 0) + Math.abs(item.amount))
  }
  return actual
}

export function patrimonyRootAmounts(summary: PatrimonySummary): {
  assets: number
  liabilities: number
  netWorth: number
  /** @deprecated Prefer netWorth (signed). */
  netWorthAbs: number
} {
  return {
    assets: Math.abs(summary.assetsTotal),
    liabilities: Math.abs(summary.liabilitiesTotal),
    netWorth: summary.netWorth,
    netWorthAbs: Math.abs(summary.netWorth),
  }
}

export { CASH_FLOW_SECTIONS }

/** True from the first installment onward. Earlier months stay hidden. */
export function lifeProjectStartedBy(contributionStartYm: string, ym: string): boolean {
  return contributionStartYm <= ym
}

/**
 * Life-project lines stay hidden before the first installment, even when a
 * later month's amount leaked into this one. From that installment on, the
 * line stays for every later month.
 */
export function lifeProjectAccountVisibleOnRaioX(
  ym: string,
  planned: number,
  actual: number,
  projects: { contributionStartYm: string }[],
): boolean {
  if (projects.length === 0) {
    return actual > 0.001 || planned > 0.001
  }
  return projects.some((project) => lifeProjectStartedBy(project.contributionStartYm, ym))
}

/** Debts still open for the asterisk popup (settled ones never appear). */
export function debtsForCategoryPopup<
  T extends { categoryId: string; openAmount: number; paidAt?: string | null },
>(debts: T[], categoryId: string): T[] {
  return debts.filter(
    (debt) =>
      debt.categoryId === categoryId &&
      debt.openAmount > 0.001 &&
      (debt.paidAt == null || debt.paidAt === ''),
  )
}

/**
 * Categories the Dívidas filter keeps for the selected period:
 * debts marked in those months, patrimônio passivo with a balance
 * (financiamento, dívida longa and the other liabilities), and planned
 * lines with no lançamento in the period.
 */
export function debtFilterCategoryIds(input: {
  accounts: { id: string; parentId: string | null; level: string; section: string }[]
  debts: { categoryId: string; competenceYm: string; openAmount: number }[]
  months: readonly string[]
  planned: Map<string, number>
  actual: Map<string, number>
  hasEntries: (id: string) => boolean
  liabilities: { categoryId: string; amount: number }[]
}): Set<string> {
  const months = new Set(input.months)
  const ids = new Set<string>()
  for (const debt of input.debts) {
    if (debt.openAmount > 0.001 && months.has(debt.competenceYm)) {
      ids.add(debt.categoryId)
    }
  }
  for (const item of input.liabilities) {
    if (item.amount > 0.001) {
      ids.add(item.categoryId)
    }
  }
  const posted = (id: string) =>
    input.hasEntries(id) || (input.actual.get(id) ?? 0) > 0.001
  for (const account of input.accounts) {
    if (account.level !== 'Analytical') {
      continue
    }
    if (account.section === 'Liability') {
      const plannedAmount = input.planned.get(account.id) ?? 0
      const actualAmount = input.actual.get(account.id) ?? 0
      if (plannedAmount > 0.001 || actualAmount > 0.001) {
        ids.add(account.id)
      }
    }
    if ((input.planned.get(account.id) ?? 0) > 0.001 && !posted(account.id)) {
      ids.add(account.id)
    }
  }
  return ids
}

export function branchHasOpenDebt(
  accountId: string,
  byParent: Map<string | null, { id: string }[]>,
  openDebtIds: Set<string>,
): boolean {
  if (openDebtIds.has(accountId)) {
    return true
  }
  return (byParent.get(accountId) ?? []).some((child) =>
    branchHasOpenDebt(child.id, byParent, openDebtIds),
  )
}

export function branchHasUnposted(
  accountId: string,
  byParent: Map<string | null, { id: string }[]>,
  planned: Map<string, number>,
  hasEntries: (id: string) => boolean,
): boolean {
  const children = byParent.get(accountId) ?? []
  if (children.length === 0) {
    return (planned.get(accountId) ?? 0) > 0.001 && !hasEntries(accountId)
  }
  return children.some((child) => branchHasUnposted(child.id, byParent, planned, hasEntries))
}
