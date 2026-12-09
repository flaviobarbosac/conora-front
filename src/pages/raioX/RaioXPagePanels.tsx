import type { Category, CategorySection, Entry } from '../../api/finance'
import { type RaioXTreeFilter } from '../../lib/raioXReturn'
import { ProgressToneLegend } from '../../components/ProgressToneLegend'
import { compareCategorySiblings } from '../../lib/categoryOrder'
import pageStyles from '../pageStyles'
import raioStyles from './raioX.module.css'
import {
  MONTHS_MAX,
  MONTHS_MIN,
  MONTH_MARKS,
  RAIOX_ANCHORS,
  RaioXAccountBlock,
  scrollToRaioXAnchor,
} from './raioXShared'

const styles = { ...pageStyles, ...raioStyles }

export function buildTreeMenuItems(
  heads: Array<Category | undefined>,
  byParent: Map<string | null, Category[]>,
): Category[] {
  const items: Category[] = []
  for (const head of heads) {
    if (!head) continue
    items.push(...(byParent.get(head.id) ?? []))
  }
  return items.sort(compareCategorySiblings)
}

const CATEGORY_MENU = [
  { code: 'DISC', label: 'Desconto sobre renda' },
  { code: 'ESS_DEBT', label: 'Dívidas e despesas financeiras' },
  { code: 'ESS', label: 'Essencial' },
  { code: 'LIFE', label: 'Projeto de vida' },
  { code: 'SOC', label: 'Social' },
  { code: 'INC_BENEFIT', label: 'Benefícios recebidos' },
  { code: 'INC_OTHER', label: 'Outras receitas' },
  { code: 'INC_WORK', label: 'Receitas de trabalho' },
  { code: 'ASSET', label: 'Ativo' },
  { code: 'PATRIMONY', label: 'Passivo' },
] as const

export function RaioXAnchorsNav({
  treeMenuOpen,
  accounts,
  setTreeMenuOpen,
  onJump,
}: {
  treeMenuOpen: boolean
  accounts: Category[]
  setTreeMenuOpen: (value: boolean | ((open: boolean) => boolean)) => void
  onJump: (accountId: string) => void
}) {
  const byCode = new Map(
    accounts.flatMap((account) => (account.code ? [[account.code, account] as const] : [])),
  )
  return (
    <nav
      className={styles.raioxAnchors}
      aria-label="Seções do Raio-X"
      onClick={(event) => event.stopPropagation()}
    >
      <div className={styles.raioxAnchorsScroll}>
        {RAIOX_ANCHORS.map((anchor) => (
          <button
            key={anchor.id}
            type="button"
            className={styles.raioxAnchor}
            onClick={() => {
              setTreeMenuOpen(false)
              scrollToRaioXAnchor(anchor.id)
            }}
          >
            {anchor.label}
          </button>
        ))}
      </div>
      <div className={styles.raioxAnchorMenu}>
        <button
          type="button"
          className={styles.raioxAnchor}
          aria-expanded={treeMenuOpen}
          aria-haspopup="menu"
          aria-controls="raiox-tree-menu"
          onClick={() => setTreeMenuOpen((openMenu) => !openMenu)}
        >
          Categorias
        </button>
        {treeMenuOpen ? (
          <div id="raiox-tree-menu" className={styles.raioxAnchorDropdown} role="menu">
            {CATEGORY_MENU.map((item) => {
              const account = byCode.get(item.code)
              return (
                <button
                  key={item.code}
                  type="button"
                  role="menuitem"
                  className={styles.raioxAnchorOption}
                  disabled={!account}
                  onClick={() => {
                    if (account) onJump(account.id)
                  }}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
    </nav>
  )
}

export function RaioXPeriodLeakageControls({
  months,
  treeFilter,
  setMonths,
  onTreeFilter,
  onClearTreeFilter,
}: {
  months: number
  treeFilter: RaioXTreeFilter | null
  setMonths: (value: number | ((current: number) => number)) => void
  onTreeFilter: (choice: RaioXTreeFilter) => void
  onClearTreeFilter: () => void
}) {
  const period = months === 1 ? 'Este mês' : `${months} meses`
  const filter =
    treeFilter === 'leakage'
      ? 'Só vazamento'
      : treeFilter === 'debts'
        ? 'Dívidas'
        : treeFilter === 'unposted'
          ? 'Sem lançamento'
          : 'sem filtro'
  return (
    <div className={styles.raioxControls} onClick={(event) => event.stopPropagation()}>
      <details className={styles.controlsAccordion}>
        <summary className={styles.controlsSummary}>
          <span className={styles.leakageText}>
            <span className={styles.leakageTitle}>Período e filtros</span>
            <span className={styles.leakageHint}>
              {period}, {filter}
            </span>
          </span>
        </summary>
        <div className={styles.controlsAccordionBody}>
          <div className={styles.periodSlider}>
        <span className={styles.periodSliderValue} id="raiox-period-label">
          {months === 1 ? 'Período: este mês' : `Período: ${months} meses`}
        </span>
        <div className={styles.periodSliderControls}>
          <button
            type="button"
            className={styles.periodSliderStep}
            aria-label="Diminuir meses"
            disabled={months <= MONTHS_MIN}
            onClick={() => setMonths((current) => Math.max(MONTHS_MIN, current - 1))}
          >
            −
          </button>
          <div className={styles.periodSliderTrack}>
            <input
              type="range"
              min={MONTHS_MIN}
              max={MONTHS_MAX}
              step={1}
              value={months}
              list="raiox-month-marks"
              aria-labelledby="raiox-period-label"
              aria-valuemin={MONTHS_MIN}
              aria-valuemax={MONTHS_MAX}
              aria-valuenow={months}
              aria-valuetext={months === 1 ? 'Período: este mês' : `Período: ${months} meses`}
              onChange={(event) => setMonths(Number(event.target.value))}
            />
            <datalist id="raiox-month-marks">
              {MONTH_MARKS.map((mark) => (
                <option key={mark} value={mark} label={String(mark)} />
              ))}
            </datalist>
            <div className={styles.periodSliderMarks} aria-hidden>
              {MONTH_MARKS.map((mark) => (
                <button
                  key={mark}
                  type="button"
                  className={
                    months === mark
                      ? `${styles.periodSliderMark} ${styles.periodSliderMarkActive}`
                      : styles.periodSliderMark
                  }
                  style={{
                    left: `${((mark - MONTHS_MIN) / (MONTHS_MAX - MONTHS_MIN)) * 100}%`,
                  }}
                  tabIndex={-1}
                  onClick={() => setMonths(mark)}
                >
                  {mark}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className={styles.periodSliderStep}
            aria-label="Aumentar meses"
            disabled={months >= MONTHS_MAX}
            onClick={() => setMonths((current) => Math.min(MONTHS_MAX, current + 1))}
          >
            +
          </button>
        </div>
      </div>
      <div className={styles.leakageFilterRow} data-guard-ignore>
        <div className={styles.leakageFilterChoices} role="radiogroup" aria-label="Filtro da árvore">
        <label className={styles.leakageFilter}>
          <span className={styles.leakageCheck}>
            <input
              type="radio"
              name="raioxTreeFilter"
              checked={treeFilter === 'leakage'}
              onChange={() => onTreeFilter('leakage')}
              onClick={(event) => {
                if (treeFilter !== 'leakage') return
                event.preventDefault()
                onTreeFilter('leakage')
              }}
            />
          </span>
          <span className={styles.leakageText}>
            <span className={styles.leakageTitle}>Só vazamento (&gt; 100%)</span>
            <span className={styles.leakageHint}>Conta sintética acima de 100%</span>
          </span>
        </label>
        <label className={styles.leakageFilter}>
          <span className={styles.leakageCheck}>
            <input
              type="radio"
              name="raioxTreeFilter"
              checked={treeFilter === 'debts'}
              onChange={() => onTreeFilter('debts')}
              onClick={(event) => {
                if (treeFilter !== 'debts') return
                event.preventDefault()
                onTreeFilter('debts')
              }}
            />
          </span>
          <span className={styles.leakageText}>
            <span className={styles.leakageTitle}>Dívidas</span>
            <span className={styles.leakageHint}>
              {months === 1
                ? 'Deste mês, com passivo e sem lançamento'
                : 'Do período, com passivo e sem lançamento'}
            </span>
          </span>
        </label>
        <label className={styles.leakageFilter}>
          <span className={styles.leakageCheck}>
            <input
              type="radio"
              name="raioxTreeFilter"
              checked={treeFilter === 'unposted'}
              onChange={() => onTreeFilter('unposted')}
              onClick={(event) => {
                if (treeFilter !== 'unposted') return
                event.preventDefault()
                onTreeFilter('unposted')
              }}
            />
          </span>
          <span className={styles.leakageText}>
            <span className={styles.leakageTitle}>Sem lançamento</span>
            <span className={styles.leakageHint}>Previsto no período, sem lançamento</span>
          </span>
        </label>
        </div>
        <button
          type="button"
          className={styles.leakageClear}
          disabled={treeFilter == null}
          onClick={onClearTreeFilter}
        >
          <span className={styles.leakageText}>
            <span className={styles.leakageTitle}>Limpar filtro</span>
            <span className={styles.leakageHint}>Zera os três filtros</span>
          </span>
        </button>
      </div>
        </div>
      </details>
    </div>
  )
}

export function RaioXTreeList({
  rootRows,
  byParent,
  planned,
  actual,
  open,
  highlighted,
  entriesByAccount,
  categoryNameById,
  bankNameById,
  leakageOnly,
  debtsOnly,
  unpostedOnly,
  openDebtIds,
  debtMarkIds,
  freeLimited,
  categoryUnlocked,
  onToggle,
  onSelect,
  onOpenEntry,
  onOpenActual,
  onUnbudgetedClick,
  onOpenDebts,
}: {
  rootRows: Category[]
  byParent: Map<string | null, Category[]>
  planned: Map<string, number>
  actual: Map<string, number>
  open: Set<string>
  highlighted: CategorySection[]
  entriesByAccount: Map<string, Entry[]>
  categoryNameById: Map<string, string>
  bankNameById: Map<string, string>
  leakageOnly: boolean
  debtsOnly: boolean
  unpostedOnly: boolean
  openDebtIds: Set<string>
  debtMarkIds: Set<string>
  freeLimited: boolean
  categoryUnlocked: (account: Category) => boolean
  onToggle: (id: string) => void
  onSelect: (id: string) => void
  onOpenEntry: (entry: Entry) => void
  onOpenActual: (account: Category, launchEntries: Entry[]) => void
  onUnbudgetedClick: (accountId: string) => void
  onOpenDebts: (accountId: string) => void
}) {
  return (
    <div id="raiox-arvore" className={styles.raioxList}>
      <div className={styles.raioxTreeHead}>
        <div className={styles.raioxTreeHeadHints}>
          <ProgressToneLegend />
        </div>
      </div>
      <div className={`${styles.raioxRow} ${styles.raioxHead}`} aria-hidden={false}>
        <span />
        <span>Categoria</span>
        <span className={styles.raioxTotals}>
          <span title="Previsto">Previsto</span>
          <span title="Realizado">Realizado</span>
          <span title="Percentual">%</span>
        </span>
      </div>
      {rootRows.map((account) => (
        <RaioXAccountBlock
          key={account.id}
          account={account}
          depth={0}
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
          onToggle={onToggle}
          onSelect={onSelect}
          onOpenEntry={onOpenEntry}
          onOpenActual={onOpenActual}
          onUnbudgetedClick={onUnbudgetedClick}
          onOpenDebts={onOpenDebts}
        />
      ))}
    </div>
  )
}

export function RaioXFilterCelebrate({ messages }: { messages: string[] }) {
  if (messages.length === 0) {
    return null
  }
  return (
    <section id="raiox-arvore" className={styles.celebrateInline} aria-label="Parabéns">
      <img
        className={styles.celebrateSymbol}
        src={`${import.meta.env.BASE_URL}brand/simbolo.png`}
        alt=""
        width={72}
        height={72}
      />
      <h2 className={styles.celebrateTitle}>Parabéns</h2>
      {messages.map((message) => (
        <p key={message} className={styles.celebrateMessage}>
          {message}
        </p>
      ))}
    </section>
  )
}
