import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { budgetsApi } from '../api/finance'
import { PageHeader } from '../components/PageHeader'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useLoad } from '../hooks/useLoad'
import { currentCompetence, formatCompetence, formatMoney } from '../lib/format'
import styles from './pageStyles'

const ALERT_STATUS = new Set(['Attention', 'Limit', 'Exceeded'])

export function BudgetAttentionPage() {
  const [searchParams] = useSearchParams()
  const [ym] = useState(() => searchParams.get('competenceYm') || currentCompetence())
  const budget = useLoad(() => budgetsApi.get(ym), [ym])

  const rows = useMemo(() => {
    const lines = budget.data?.lines ?? []
    return lines
      .filter(
        (line) =>
          !line.isGroup &&
          line.categoryId &&
          line.percent != null &&
          ALERT_STATUS.has(line.status) &&
          !(line.section === 'Income' && line.status === 'Exceeded'),
      )
      .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))
  }, [budget.data])

  return (
    <div className={styles.page}>
      <PageHeader title="Atenção no orçamento" kicker={formatCompetence(ym)} />
      {budget.loading ? <Loading /> : null}
      <ErrorText message={budget.error} />
      {!budget.loading && !budget.error && rows.length === 0 ? (
        <p className={styles.muted}>Nenhuma categoria passou do alerta neste mês.</p>
      ) : null}
      {rows.length > 0 ? (
        <ul className={styles.list}>
          {rows.map((line) => (
            <li key={line.categoryId}>
              <Link
                className={styles.rowLink}
                to={`/raio-x?competenceYm=${encodeURIComponent(ym)}&categoryId=${encodeURIComponent(line.categoryId ?? '')}`}
              >
                <span>
                  <strong>{line.categoryName}</strong>
                  <span className={styles.muted}> {line.groupName}</span>
                </span>
                <span>
                  <strong>{line.percent?.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong>
                  <span className={styles.muted}> {formatMoney(line.actualAmount)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
