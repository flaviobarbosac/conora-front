import { useState } from 'react'
import { Link } from 'react-router-dom'
import { dashboardApi, entriesApi, exportApi } from '../api/finance'
import { CompetencePicker } from '../components/CompetencePicker'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/Button'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { useLookups } from '../hooks/useLookups'
import { currentCompetence, downloadBlob, formatDate, formatMoney } from '../lib/format'
import styles from './pageStyles'

const TILES: ReadonlyArray<{ to: string; title: string; text: string }> = []

export function MorePage() {
  const [ym, setYm] = useState(currentCompetence)
  const report = useLoad(() => dashboardApi.monthlyReport(ym), [ym])
  const entries = useLoad(() => entriesApi.list({ competenceYm: ym, take: 500 }), [ym])
  const lookups = useLookups()
  const files = useAction()

  async function download(load: () => Promise<{ blob: Blob; fileName: string }>) {
    await files.run(async () => {
      const { blob, fileName } = await load()
      downloadBlob(blob, fileName)
    })
  }

  const data = report.data
  const launchRows = (entries.data?.items ?? []).filter(
    (entry) => entry.type === 'Income' || entry.type === 'Expense',
  )

  return (
    <div className={styles.page}>
      <PageHeader kicker="Mais" title="Relatórios" actions={<CompetencePicker value={ym} onChange={setYm} />} />

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Resumo do mês</h2>
        <ErrorText message={report.error ?? entries.error} />
        {(report.loading && !data) || (entries.loading && !entries.data) ? <Loading /> : null}
        {data ? (
          <>
            <div className={styles.grid3}>
              <div className={styles.stat}>
                <span>Renda</span>
                <strong>{formatMoney(data.summary.incomeTotal)}</strong>
              </div>
              <div className={styles.stat}>
                <span>Despesas</span>
                <strong>{formatMoney(data.summary.expenseTotal)}</strong>
              </div>
              <div className={styles.stat}>
                <span>Resultado</span>
                <strong className={data.summary.result < 0 ? styles.negative : styles.positive}>
                  {formatMoney(data.summary.result)}
                </strong>
              </div>
            </div>
            <p className={styles.muted}>
              Em {data.previousYm}: despesas de {formatMoney(data.previousExpenseTotal)} (variação{' '}
              {formatMoney(data.expenseDelta)}) e resultado de {formatMoney(data.previousResult)}.
            </p>
            {launchRows.length > 0 ? (
              <>
                <h3 className={styles.sectionTitle}>Lista de lançamentos</h3>
                <ul className={styles.list}>
                  {launchRows.map((entry) => {
                    const categoryName = entry.categoryId
                      ? lookups.categoryName(entry.categoryId)
                      : null
                    const description = entry.description?.trim() || categoryName || 'Lançamento'
                    return (
                      <li key={entry.id} className={styles.row}>
                        <span className={styles.rowMain}>
                          <strong>{description}</strong>
                          <span className={styles.rowSub}>
                            {formatDate(entry.occurredAt)}
                            {categoryName ? ` · ${categoryName}` : ''}
                          </span>
                        </span>
                        <span className={styles.amount}>{formatMoney(entry.amount)}</span>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : null}
          </>
        ) : null}
        <ErrorText message={files.error} />
        <div className={styles.actions}>
          <Button variant="secondary" disabled={files.busy} onClick={() => void download(() => exportApi.entries(ym))}>
            Exportar lançamentos (CSV)
          </Button>
          <Button variant="secondary" disabled={files.busy} onClick={() => void download(() => exportApi.summary(ym))}>
            Exportar resumo
          </Button>
          <Button variant="secondary" disabled={files.busy} onClick={() => void download(() => exportApi.reportXlsx(ym))}>
            Exportar relatório (XLSX)
          </Button>
        </div>
      </section>

      <nav className={styles.tiles} aria-label="Mais opções">
        {TILES.map((tile) => (
          <Link key={tile.to} to={tile.to} className={styles.tile}>
            <strong>{tile.title}</strong>
            <span>{tile.text}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}
