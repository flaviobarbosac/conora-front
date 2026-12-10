import { useState } from 'react'
import { Link } from 'react-router-dom'
import { dashboardApi, exportApi } from '../api/finance'
import { CompetencePicker } from '../components/CompetencePicker'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/Button'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { currentCompetence, downloadBlob, formatDate, formatMoney } from '../lib/format'
import styles from './pageStyles'

const TILES: ReadonlyArray<{ to: string; title: string; text: string }> = []

export function MorePage() {
  const [ym, setYm] = useState(currentCompetence)
  const report = useLoad(() => dashboardApi.monthlyReport(ym), [ym])
  const files = useAction()

  async function download(load: () => Promise<{ blob: Blob; fileName: string }>) {
    await files.run(async () => {
      const { blob, fileName } = await load()
      downloadBlob(blob, fileName)
    })
  }

  const data = report.data
  const reportRows = data?.entries ?? []

  return (
    <div className={styles.page}>
      <PageHeader kicker="Mais" title="Relatórios" actions={<CompetencePicker value={ym} onChange={setYm} />} />

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Resumo do mês</h2>
        <ErrorText message={report.error} />
        {report.loading && !data ? <Loading /> : null}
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
            {reportRows.length > 0 ? (
              <>
                <h3 className={styles.sectionTitle}>Lista de registros</h3>
                <ul className={styles.list}>
                  {reportRows.map((row, idx) => {
                    const description = row.description?.trim() || row.category || row.type
                    const meta = [
                      formatDate(row.date),
                      row.type,
                      row.mainCategory,
                      row.category,
                      row.account,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                    return (
                      <li key={`${row.date}-${idx}`} className={styles.row}>
                        <span className={styles.rowMain}>
                          <strong>{description}</strong>
                          <span className={styles.rowSub}>{meta}</span>
                        </span>
                        <span className={styles.amount}>{formatMoney(row.amount)}</span>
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
