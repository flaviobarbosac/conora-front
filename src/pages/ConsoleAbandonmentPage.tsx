import { useState } from 'react'
import { consoleApi, type JourneyAbandonmentRow } from '../api/finance'
import { ErrorText, Loading, Empty } from '../components/ui/Feedback'
import { Field } from '../components/ui/Field'
import { useLoad } from '../hooks/useLoad'
import { matchesPersonName, screenName, timelineLine } from '../lib/abandonmentTimeline'
import { formatDateTime } from '../lib/format'
import layout from './pageStyles'
import styles from './ConsoleAbandonmentPage.module.css'

function Person({ row }: { row: JourneyAbandonmentRow }) {
  const when = [
    row.email,
    row.lastSeenAt ? `último ${formatDateTime(row.lastSeenAt)}` : null,
    row.onboardingCompleted ? null : 'onboarding incompleto',
  ].filter(Boolean)
  const timeline = row.timeline ?? []

  return (
    <li className={styles.person}>
      <details className={styles.details}>
        <summary className={styles.summary}>
          <strong>{row.name || row.email}</strong>
          <p className={styles.stop}>Parou em {screenName(row.lastPath)}</p>
          <p className={styles.meta}>Entrou por {screenName(row.firstPath)}</p>
          <p className={styles.meta}>{when.join(' · ')}</p>
          <p className={styles.hint}>Ver linha do tempo</p>
        </summary>
        {timeline.length === 0 ? (
          <p className={styles.meta}>Sem eventos neste período.</p>
        ) : (
          <ol className={styles.timeline}>
            {timeline.map((step, index) => (
              <li key={`${step.at}-${step.kind}-${index}`}>
                <span className={styles.when}>{formatDateTime(step.at)}</span>
                <span>{timelineLine(step)}</span>
              </li>
            ))}
          </ol>
        )}
      </details>
    </li>
  )
}

function Group({ title, rows }: { title: string; rows: JourneyAbandonmentRow[] }) {
  if (rows.length === 0) return null
  return (
    <section className={styles.group}>
      <h2>
        {title} · {rows.length}
      </h2>
      <ul className={styles.people}>
        {rows.map((row) => (
          <Person key={row.usuarioId} row={row} />
        ))}
      </ul>
    </section>
  )
}

/** Console view: who browsed in 30 days, where they stopped, and whether they posted an entry. */
export function ConsoleAbandonmentPage() {
  const data = useLoad(() => consoleApi.abandonment(), [])
  const [nameQuery, setNameQuery] = useState('')
  const rows = data.data ?? []
  const visible = rows.filter((row) => matchesPersonName(row.name, nameQuery))
  const stopped = visible.filter((row) => !row.hasEntry)
  const launched = visible.filter((row) => row.hasEntry)
  const searching = nameQuery.trim().length > 0

  return (
    <div className={`${layout.page} ${styles.page}`}>
      <header className={layout.header}>
        <div>
          <h1>Abandono</h1>
          <p className={layout.muted}>Quem navegou nos últimos 30 dias, separado entre quem ainda não lançou e quem já lançou.</p>
        </div>
      </header>

      {rows.length > 0 ? (
        <div className={styles.search}>
          <Field
            label="Buscar por nome"
            name="abandonmentName"
            type="search"
            placeholder="Nome da pessoa"
            value={nameQuery}
            onChange={(event) => setNameQuery(event.target.value)}
            autoComplete="off"
          />
        </div>
      ) : null}

      <ErrorText message={data.error} />
      {data.loading && !data.data ? <Loading /> : null}
      {data.data && rows.length === 0 ? <Empty>Nenhum rastro de jornada ainda.</Empty> : null}
      {searching && visible.length === 0 ? <Empty>Nenhuma pessoa com esse nome.</Empty> : null}

      {visible.length > 0 ? (
        <>
          <div className={styles.totals}>
            <div className={styles.total}>
              <span>Pessoas</span>
              <strong>{visible.length}</strong>
            </div>
            <div className={styles.total}>
              <span>Sem lançamento</span>
              <strong>{stopped.length}</strong>
            </div>
            <div className={styles.total}>
              <span>Já lançou</span>
              <strong>{launched.length}</strong>
            </div>
          </div>
          <div className={styles.groups}>
            <Group title="Sem lançamento" rows={stopped} />
            <Group title="Já lançou" rows={launched} />
          </div>
        </>
      ) : null}
    </div>
  )
}
