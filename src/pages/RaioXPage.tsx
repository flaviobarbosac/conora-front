import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { entryDisplayDescription, monthsApi, patrimonyApi, pendingDebtsApi, type Category, type Entry } from '../api/finance'
import { CompetencePicker } from '../components/CompetencePicker'
import { LandscapeHint } from '../components/LandscapeHint'
import { PageHeader } from '../components/PageHeader'
import { SharingViewToggle } from '../components/SharingViewToggle'
import { Button } from '../components/ui/Button'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useLoad } from '../hooks/useLoad'
import { useRaioXPageController } from '../hooks/useRaioXPageController'
import { FREE_TIER_CATEGORY_LABEL, isFreeCategoryCode } from '../lib/freeTier'
import {
  branchHasOpenDebt,
  branchHasUnposted,
  debtFilterCategoryIds,
  debtsForCategoryPopup,
  expenseActualTotal,
  focusSections,
  sectionHead,
  sectionPlannedActual,
  sumBranch,
  type RaioXFocus,
} from '../lib/raioX'
import { useFeedbackScreenResumo } from '../lib/feedbackScreenContext'
import { formatCompetence, formatDate, formatMoney } from '../lib/format'
import { nextRaioXTreeFilter, saveRaioXReturn } from '../lib/raioXReturn'
import pageStyles from './pageStyles'
import {
  RaioXAnchorsNav,
  RaioXFilterCelebrate,
  RaioXPeriodLeakageControls,
  RaioXTreeList,
} from './raioX/RaioXPagePanels'
import raioStyles from './raioX/raioX.module.css'
import {
  MONTHS_MIN,
  RaioXHero,
  sumYearExpenseActual,
  RaioXSideCards,
  ancestorIds,
  sumYearField,
  sumYearSection,
} from './raioX/raioXShared'

const styles = { ...pageStyles, ...raioStyles }

export function RaioXPage() {
  const navigate = useNavigate()
  const {
    freeLimited,
    fullAccess,
    ym,
    setYm,
    months,
    setMonths,
    focus,
    setFocus,
    open,
    setOpen,
    scope,
    setScope,
    treeFilter,
    setTreeFilter,
    treeMenuOpen,
    setTreeMenuOpen,
    monthList,
    budget,
    yearsBudget,
    accounts,
    entries,
    planned,
    actual,
    list,
    byParent,
    rootRows,
    hasLeakage,
    categoryNameById,
    bankNameById,
    entriesByAccount,
    projects,
  } = useRaioXPageController()
  const openDebts = useLoad(() => pendingDebtsApi.list(), [ym])
  const patrimony = useLoad(() => patrimonyApi.get(), [])
  const monthStatus = useLoad(() => monthsApi.get(ym), [ym])
  const monthClosed = monthStatus.data?.isClosed === true
  const leakageOnly = treeFilter === 'leakage'
  const debtsOnly = treeFilter === 'debts'
  const unpostedOnly = treeFilter === 'unposted'
  const [debtCategoryId, setDebtCategoryId] = useState<string | null>(null)
  const periodDebts = (openDebts.data ?? []).filter(
    (debt) => debt.openAmount > 0.001 && monthList.includes(debt.competenceYm),
  )
  const debtMarkIds = new Set(periodDebts.map((debt) => debt.categoryId))
  const openDebtIds = useMemo(
    () =>
      debtFilterCategoryIds({
        accounts: list,
        debts: openDebts.data ?? [],
        months: monthList,
        planned,
        actual,
        hasEntries: (id) => (entriesByAccount.get(id)?.length ?? 0) > 0,
        liabilities: (patrimony.data?.items ?? [])
          .filter((item) => item.section === 'Liability')
          .map((item) => ({ categoryId: item.categoryId, amount: item.amount })),
      }),
    [list, openDebts.data, monthList, planned, actual, entriesByAccount, patrimony.data],
  )
  const listedDebts = debtsForCategoryPopup(periodDebts, debtCategoryId ?? '')
  const hasDebt = rootRows.some((root) => branchHasOpenDebt(root.id, byParent, openDebtIds))
  const hasUnposted = rootRows.some((root) =>
    branchHasUnposted(root.id, byParent, planned, (id) => (entriesByAccount.get(id)?.length ?? 0) > 0),
  )
  const filterPraises: string[] = []
  if (rootRows.length > 0) {
    if ((monthClosed || leakageOnly) && !hasLeakage) {
      filterPraises.push('Parabéns, você não teve vazamentos esse mês.')
    }
    if ((monthClosed || debtsOnly) && !hasDebt) {
      filterPraises.push('Parabéns, você não tem dívidas.')
    }
    if ((monthClosed || unpostedOnly) && !hasUnposted) {
      filterPraises.push('Parabéns, você lançou tudo que era necessário.')
    }
  }

  function toggle(id: string) {
    setFocus(null)
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function toggleFocus(next: RaioXFocus) {
    setFocus((current) => (current === next ? null : next))
  }

  function clearFocus() {
    setFocus(null)
    setTreeMenuOpen(false)
  }

  function jumpToTreeAccount(accountId: string) {
    setTreeMenuOpen(false)
    setFocus(null)
    const ancestors = ancestorIds(accountId, list)
    setOpen((current) => {
      const next = new Set(current)
      next.add(accountId)
      for (const id of ancestors) {
        next.add(id)
      }
      return next
    })
    window.setTimeout(() => {
      const target =
        document.getElementById(`raiox-account-${accountId}`) ??
        [...ancestors]
          .reverse()
          .map((id) => document.getElementById(`raiox-account-${id}`))
          .find(Boolean) ??
        document.getElementById('raiox-arvore')
      target?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 60)
  }

  function openBudgetForAccount(accountId: string) {
    const returnPath = raioXReturnPath()
    const openWithAncestors = new Set(open)
    openWithAncestors.add(accountId)
    for (const id of ancestorIds(accountId, list)) {
      openWithAncestors.add(id)
    }
    saveRaioXReturn({
      path: returnPath,
      scrollY: window.scrollY,
      openIds: [...openWithAncestors],
      competenceYm: ym,
      months,
      treeFilter,
      categoryId: accountId,
    })
    const params = new URLSearchParams({
      competenceYm: ym,
      categoryId: accountId,
      returnTo: returnPath,
    })
    navigate(`/orcamento?${params.toString()}`)
  }

  function categoryUnlocked(account: Category): boolean {
    if (fullAccess) return true
    if (account.level !== 'Analytical') {
      return true
    }
    return isFreeCategoryCode(account.code)
  }

  function raioXReturnPath() {
    const returnParams = new URLSearchParams({ competenceYm: ym })
    if (months > MONTHS_MIN) {
      returnParams.set('months', String(months))
    }
    return `/raio-x?${returnParams.toString()}`
  }

  function openBusca(filters: {
    competenceYm?: string
    search?: string
    categoryId?: string
    type?: string
  }) {
    const returnPath = raioXReturnPath()
    const openWithAncestors = new Set(open)
    if (filters.categoryId) {
      openWithAncestors.add(filters.categoryId)
      for (const id of ancestorIds(filters.categoryId, list)) {
        openWithAncestors.add(id)
      }
    }
    saveRaioXReturn({
      path: returnPath,
      scrollY: window.scrollY,
      openIds: [...openWithAncestors],
      competenceYm: ym,
      months,
      treeFilter,
      categoryId: filters.categoryId,
    })
    const params = new URLSearchParams({
      competenceYm: filters.competenceYm || ym,
      returnTo: returnPath,
    })
    if (filters.search?.trim()) {
      params.set('search', filters.search.trim())
    }
    if (filters.categoryId) {
      params.set('categoryId', filters.categoryId)
    }
    if (filters.type) {
      params.set('type', filters.type)
    }
    navigate(`/lancamentos/busca?${params.toString()}`)
  }

  function openEntry(entry: Entry) {
    // From Raio-X: always open busca filtered by the clicked launch — never the edit form.
    // Includes ProjectContribution (projeto de vida).
    const search = entryDisplayDescription(entry).trim()
    openBusca({
      competenceYm: entry.competenceYm || ym,
      search: search || undefined,
      categoryId: entry.categoryId ?? undefined,
      type: entry.type === 'Expense' || entry.type === 'Income' ? entry.type : undefined,
    })
  }

  function openActualForAccount(account: Category, launchEntries: Entry[]) {
    if (!categoryUnlocked(account)) return
    if (launchEntries.length === 1) {
      openEntry(launchEntries[0])
      return
    }
    if (launchEntries.length > 1) {
      openBusca({ categoryId: account.id })
      return
    }
    if (account.section === 'LifeProject' && account.level === 'Analytical') {
      openBusca({ categoryId: account.id, search: account.name })
      return
    }
    setOpen((prev) => new Set(prev).add(account.id))
  }

  const data = budget.data
  const highlighted = focusSections(focus)
  const loadingRange = months > 1 && yearsBudget.loading && !yearsBudget.data
  const rangeIncome = sumYearField(yearsBudget.data ?? [], monthList, 'receivedIncome')
  const rangeBalance = sumYearField(yearsBudget.data ?? [], monthList, 'monthResult')
  const firstMonthYm = monthList[0] ?? ym
  const rangeOpeningBalance =
    (yearsBudget.data ?? [])
      .flatMap((year) => year.totals)
      .find((cell) => cell.competenceYm === firstMonthYm)?.openingBalance ?? 0
  const openingBalance = months === 1 ? (data?.openingBalance ?? 0) : rangeOpeningBalance
  const incomeActual = months === 1 ? Math.abs(data?.receivedIncome ?? 0) : rangeIncome
  const discountMonth =
    months === 1 && data ? sectionPlannedActual(data, 'Discount') : null
  // Display: planned when nothing realized yet. Gastável must NOT subtract planned (renda líquida).
  const discountDisplay =
    discountMonth != null
      ? discountMonth.actual > 0.001
        ? discountMonth.actual
        : discountMonth.planned
      : sumYearSection(yearsBudget.data ?? [], monthList, 'Discount')
  const expenseActual =
    months === 1 && data
      ? expenseActualTotal(data)
      : sumYearExpenseActual(yearsBudget.data ?? [], monthList)
  const discountForSpendable = discountMonth?.actual ?? 0
  const discountIsPlannedOnly =
    discountMonth != null && discountMonth.actual <= 0.001 && discountMonth.planned > 0.001
  const monthBalance =
    months === 1 ? openingBalance + incomeActual - expenseActual : openingBalance + rangeBalance
  const filterLabel = debtsOnly
    ? 'Filtro Dívidas'
    : leakageOnly
      ? 'Filtro vazamentos'
      : unpostedOnly
        ? 'Filtro sem lançamento'
        : 'Sem filtro'
  useFeedbackScreenResumo(
    `Mês ${formatCompetence(ym)}. ${filterLabel}. Total de despesas ${formatMoney(expenseActual)}.`,
  )

  return (
    <div className={`${styles.page} ${styles.raioxPage}`} onClick={clearFocus}>
      <LandscapeHint screen="raio-x" />
      <RaioXAnchorsNav
        treeMenuOpen={treeMenuOpen}
        accounts={list}
        setTreeMenuOpen={setTreeMenuOpen}
        onJump={jumpToTreeAccount}
      />
      <PageHeader
        title="Raio-X"
        actions={
          <>
            <SharingViewToggle onChange={setScope} />
            <div className={styles.raioxMonthMobile}>
              <CompetencePicker value={ym} onChange={setYm} />
            </div>
          </>
        }
      />
      <div className={styles.raioxMonthWeb}>
        <CompetencePicker value={ym} onChange={setYm} />
      </div>
      <RaioXPeriodLeakageControls
        months={months}
        treeFilter={treeFilter}
        setMonths={setMonths}
        onTreeFilter={(choice) => {
          const next = nextRaioXTreeFilter(treeFilter, choice)
          setTreeFilter(next)
          // Applying any tree filter opens every category so matching branches are fully visible.
          if (next) {
            setOpen(new Set(list.map((account) => account.id)))
          }
        }}
        onClearTreeFilter={() => setTreeFilter(null)}
      />
      <ErrorText
        message={
          budget.error ??
          accounts.error ??
          entries.error ??
          yearsBudget.error
        }
      />
      {(budget.loading && !data) || loadingRange ? <Loading /> : null}
      {data ? (
        <RaioXHero
          previousMonthBalance={openingBalance}
          incomeActual={incomeActual}
          discountActual={discountDisplay}
          expenseActual={expenseActual}
          discountForSpendable={discountForSpendable}
          discountIsPlannedOnly={discountIsPlannedOnly}
          monthBalance={monthBalance}
          focus={focus}
          onFocus={toggleFocus}
          months={months}
          ym={ym}
        />
      ) : null}
      {data ? (
        <RaioXSideCards
          budget={data}
          accounts={list}
          byParent={byParent}
          planned={planned}
          actual={actual}
          projects={projects.data ?? []}
          projectsLoading={projects.loading && !projects.data}
          scope={scope}
          focus={focus}
          onFocus={toggleFocus}
          competenceYm={ym}
          onExpandSection={(section, options) => {
            setFocus(null)
            const head = sectionHead(list, section)
            if (!head) {
              return
            }
            const focusId = options?.accountId ?? head.id
            setOpen((current) => {
              const next = new Set(current)
              next.add(head.id)
              next.add(focusId)
              for (const id of ancestorIds(focusId, list)) {
                next.add(id)
              }
              for (const root of rootRows) {
                if (root.id === head.id || ancestorIds(focusId, list).includes(root.id)) {
                  next.add(root.id)
                }
              }
              return next
            })
            // Barras do Previsto×realizado (ex.: Essencial) são sintéticas: com valor → Busca
            // (API inclui descendentes). Zerada analítica → Orçamento; sintética zerada só expande.
            const totals = sumBranch(focusId, byParent, planned, actual)
            const zerada =
              Math.abs(totals.planned) <= 0.001 && Math.abs(totals.actual) <= 0.001
            if (!zerada) {
              openBusca({ categoryId: focusId })
              return
            }
            const target = list.find((item) => item.id === focusId)
            if (target?.level === 'Analytical') {
              openBudgetForAccount(focusId)
            }
          }}
        />
      ) : null}
      {accounts.loading && !accounts.data ? <Loading /> : null}
      {freeLimited && !fullAccess ? <p className={styles.muted}>{FREE_TIER_CATEGORY_LABEL}</p> : null}
      {filterPraises.length > 0 ? <RaioXFilterCelebrate messages={filterPraises} /> : null}
      {rootRows.length > 0 ? (
        <RaioXTreeList
          rootRows={rootRows}
          byParent={byParent}
          planned={planned}
          actual={actual}
          open={open}
          highlighted={highlighted}
          entriesByAccount={entriesByAccount}
          categoryNameById={categoryNameById}
          bankNameById={bankNameById}
          leakageOnly={leakageOnly}
          debtsOnly={debtsOnly}
          unpostedOnly={unpostedOnly}
          openDebtIds={openDebtIds}
          debtMarkIds={debtMarkIds}
          freeLimited={freeLimited}
          categoryUnlocked={categoryUnlocked}
          onToggle={toggle}
          onSelect={() => {}}
          onOpenEntry={openEntry}
          onOpenActual={openActualForAccount}
          onUnbudgetedClick={openBudgetForAccount}
          onOpenDebts={setDebtCategoryId}
        />
      ) : null}
      {debtCategoryId ? (
        <div
          className={styles.sheetOverlay}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDebtCategoryId(null)
            }
          }}
        >
          <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Dívidas em aberto">
            <div className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>Dívidas em aberto</h2>
              <Button variant="ghost" onClick={() => setDebtCategoryId(null)}>
                Fechar
              </Button>
            </div>
            <ul className={styles.debtDetailList}>
              {listedDebts.map((debt) => {
                const payments = debt.payments ?? []
                const paymentLines =
                  payments.length === 0
                    ? null
                    : payments.map((payment) => {
                        const day = formatDate(payment.paidOn)
                        const monthLabel = formatCompetence(payment.paidOn.slice(0, 7)).replace(
                          /\s+de\s+\d{4}$/i,
                          '',
                        )
                        return `pagamento em ${monthLabel.toLowerCase()} de ${formatMoney(payment.amount)} no dia ${day.slice(0, 2)}`
                      })
                return (
                  <li key={debt.id} className={styles.debtDetailItem}>
                    <div className={styles.debtDetailHead}>
                      <strong>{formatCompetence(debt.competenceYm)}</strong>
                      <span className={styles.moneyValue}>{formatMoney(debt.originalAmount)}</span>
                    </div>
                    {paymentLines ? (
                      <ul className={styles.debtPaymentList}>
                        {paymentLines.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    ) : null}
                    <p className={styles.debtRemaining}>
                      Saldo restante {formatMoney(debt.openAmount)}
                    </p>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  )
}
