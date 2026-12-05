import { useEffect, useRef, useState } from 'react'
import styles from './MultiSelectCombo.module.css'

export type MultiSelectOption<T extends string> = {
  id: T
  label: string
}

type Props<T extends string> = {
  label?: string
  ariaLabel: string
  emptyLabel: string
  options: ReadonlyArray<MultiSelectOption<T>>
  selected: ReadonlyArray<T>
  onToggle: (id: T) => void
}

/** Compact multi-select combo used in console filters and broadcasts. */
export function MultiSelectCombo<T extends string>({
  label,
  ariaLabel,
  emptyLabel,
  options,
  selected,
  onToggle,
}: Props<T>) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [menuStyle, setMenuStyle] = useState<{ top: number; left: number } | null>(null)

  function placeMenu() {
    const box = button.current?.getBoundingClientRect()
    if (!box) return
    setMenuStyle({ top: box.bottom + 4, left: box.left })
  }

  useEffect(() => {
    if (!open) return
    function close(event: MouseEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', placeMenu)
    window.addEventListener('scroll', placeMenu, true)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', placeMenu)
      window.removeEventListener('scroll', placeMenu, true)
    }
  }, [open])

  const summary =
    selected.length === 0
      ? emptyLabel
      : options.filter((option) => selected.includes(option.id)).map((option) => option.label).join(', ')

  const combo = (
    <div className={styles.root} ref={root}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => {
          placeMenu()
          setOpen((current) => !current)
        }}
      >
        <span>{summary}</span>
      </button>
      {open && menuStyle ? (
        <div
          className={styles.menu}
          role="listbox"
          aria-label={ariaLabel}
          aria-multiselectable="true"
          style={{ top: menuStyle.top, left: menuStyle.left }}
        >
          {options.map((option) => (
            <label key={option.id} role="option" aria-selected={selected.includes(option.id)}>
              <input
                type="checkbox"
                checked={selected.includes(option.id)}
                onChange={() => onToggle(option.id)}
              />
              {option.label}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  )

  if (!label) return combo

  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      {combo}
    </div>
  )
}
