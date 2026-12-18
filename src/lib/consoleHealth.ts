import type { ConsoleErrorRow, ConsoleFailureKind, ConsoleKpis, ConsoleMetric } from '../api/finance'

export type HealthFailureFilter = 'all' | ConsoleFailureKind

export const HEALTH_FAILURE_FILTERS: { id: HealthFailureFilter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'fix', label: 'Só correção' },
  { id: 'expected', label: 'Só validação ou senha' },
]

export const HEALTH_FAILURE_FILTER_DEFAULT: HealthFailureFilter = 'fix'

export type HealthFailureView = {
  errors7d: number
  errors30d: number
  errorDays: ConsoleMetric[]
  errorsByStatus: ConsoleMetric[]
  errorsByArea: ConsoleMetric[]
  errorRows: ConsoleErrorRow[]
}

export function healthFailureKindLabel(kind: string): string {
  return kind === 'expected' ? 'Validação ou senha' : 'Pede correção'
}

export function healthFailureView(data: ConsoleKpis, filter: HealthFailureFilter): HealthFailureView {
  if (filter === 'all') {
    return {
      errors7d: data.errors7d,
      errors30d: data.errors30d,
      errorDays: data.errorDays,
      errorsByStatus: data.errorsByStatus,
      errorsByArea: data.errorsByArea,
      errorRows: data.errorRows,
    }
  }

  const slice = data.failureClasses?.find((item) => item.kind === filter)
  if (!slice) {
    return {
      errors7d: 0,
      errors30d: 0,
      errorDays: data.errorDays.map((row) => ({ ...row, count: 0, percent: 0 })),
      errorsByStatus: [],
      errorsByArea: [],
      errorRows: [],
    }
  }

  return {
    errors7d: slice.errors7d,
    errors30d: slice.errors30d,
    errorDays: slice.errorDays,
    errorsByStatus: slice.errorsByStatus,
    errorsByArea: slice.errorsByArea,
    errorRows: slice.errorRows,
  }
}
