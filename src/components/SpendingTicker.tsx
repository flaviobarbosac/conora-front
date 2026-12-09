import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatTickerPercent, type SpendingTickerItem } from '../lib/spendingTicker'
import styles from './SpendingTicker.module.css'

type Props = {
  ym: string
  items: SpendingTickerItem[]
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])
  return reduced
}

const LOOP_GAP_SLOTS = 10

function TickerGap({ items }: { items: SpendingTickerItem[] }) {
  const slots = Array.from({ length: LOOP_GAP_SLOTS }, (_, index) => items[index % items.length])
  return (
    <div className={styles.gap} aria-hidden="true">
      {slots.map((item, index) => (
        <span key={`${item.categoryId}-${index}`} className={styles.item}>
          <span>{item.shortName}</span>
          <span>{formatTickerPercent(item.percent)}%</span>
        </span>
      ))}
    </div>
  )
}

function TickerGroup({
  ym,
  items,
  repeats,
  hidden,
}: Props & { repeats: number; hidden: boolean }) {
  return (
    <div className={styles.group} aria-hidden={hidden ? true : undefined}>
      {Array.from({ length: repeats }, (_, copy) =>
        items.map((item) => (
          <Link
            key={`${item.categoryId}-${copy}`}
            className={styles.item}
            to={`/raio-x?competenceYm=${encodeURIComponent(ym)}&categoryId=${encodeURIComponent(item.categoryId)}`}
            title={item.name}
            tabIndex={hidden ? -1 : undefined}
          >
            <span>{item.shortName}</span>
            <span
              className={
                item.tone === 'over'
                  ? styles.percentOver
                  : item.tone === 'warn'
                    ? styles.percentWarn
                    : styles.percentInside
              }
            >
              {formatTickerPercent(item.percent)}%
            </span>
          </Link>
        )),
      )}
      <TickerGap items={items} />
    </div>
  )
}

/** Black tape of category names and percents with two decimals, moving right to left. */
export function SpendingTicker({ ym, items }: Props) {
  const reduced = useReducedMotion()
  if (items.length === 0) {
    return null
  }
  const repeats = reduced ? 1 : Math.max(1, Math.ceil(8 / items.length))
  const seconds = Math.max(16, (items.length * repeats + LOOP_GAP_SLOTS) * 3)
  return (
    <section className={styles.viewport} aria-label="Categorias no limite de gasto">
      <div
        className={styles.track}
        style={{ ['--duration' as string]: `${seconds}s` }}
      >
        <TickerGroup ym={ym} items={items} repeats={repeats} hidden={false} />
        {reduced ? null : (
          <TickerGroup ym={ym} items={items} repeats={repeats} hidden />
        )}
      </div>
    </section>
  )
}
