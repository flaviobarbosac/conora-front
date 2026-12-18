import { describe, expect, it } from 'vitest'
import type { ConsoleErrorRow, ConsoleFailureClass, ConsoleKpis, ConsoleMetric } from '../api/finance'
import {
  HEALTH_FAILURE_FILTER_DEFAULT,
  healthFailureKindLabel,
  healthFailureView,
} from './consoleHealth'

function metric(key: string, label: string, count: number): ConsoleMetric {
  return { key, label, count, base: 10, percent: count * 10 }
}

function row(partial: Partial<ConsoleErrorRow> & Pick<ConsoleErrorRow, 'title' | 'kind'>): ConsoleErrorRow {
  return {
    day: '2026-12-18',
    statusCode: partial.kind === 'expected' ? 400 : 500,
    area: 'Acesso',
    count: 1,
    ...partial,
  }
}

function slice(kind: ConsoleFailureClass['kind'], errors7d: number, title: string): ConsoleFailureClass {
  return {
    kind,
    errors7d,
    errors30d: errors7d + 4,
    errorDays: [metric(kind, kind, errors7d)],
    errorsByStatus: [metric(kind, title, errors7d)],
    errorsByArea: [metric(kind, 'Acesso', errors7d)],
    errorRows: [row({ title, kind, count: errors7d })],
  }
}

function kpis(): ConsoleKpis {
  const fix = slice('fix', 3, '500 Erro interno')
  const expected = slice('expected', 10, '400 Requisição inválida')
  return {
    generatedAtUtc: '2026-12-18T00:00:00Z',
    competenceYm: '2026-12',
    previousCompetenceYm: '2026-11',
    accounts: 1,
    active1d: 0,
    active7d: 0,
    active30d: 0,
    errors7d: 13,
    errors30d: 28,
    withBudget: 0,
    withoutBudget: 0,
    budgetWithin: 0,
    budgetOver: 0,
    budgetEmpty: 0,
    journey: [],
    achievements: [],
    previousMonth: [],
    features: [],
    weeks: [],
    errorDays: [metric('all', 'todos', 13)],
    errorsByStatus: [metric('all', 'todos', 13)],
    errorsByArea: [metric('all', 'todos', 13)],
    errorRows: [...fix.errorRows, ...expected.errorRows],
    months: [],
    trialUsers: 0,
    payingUsers: 0,
    grantedUsers: 0,
    expiredUsers: 0,
    lapsedUsers: 0,
    blockedUsers: 0,
    failureClasses: [fix, expected],
  }
}

describe('healthFailureView', () => {
  it('opens on correction only', () => {
    expect(HEALTH_FAILURE_FILTER_DEFAULT).toBe('fix')
    const view = healthFailureView(kpis(), HEALTH_FAILURE_FILTER_DEFAULT)
    expect(view.errors7d).toBe(3)
    expect(view.errors30d).toBe(7)
    expect(view.errorRows.map((item) => item.title)).toEqual(['500 Erro interno'])
  })

  it('switches the 7 and 30 day analysis', () => {
    const data = kpis()
    expect(healthFailureView(data, 'expected').errors7d).toBe(10)
    expect(healthFailureView(data, 'expected').errorRows[0]?.title).toBe('400 Requisição inválida')
    expect(healthFailureView(data, 'all').errors7d).toBe(13)
    expect(healthFailureView(data, 'all').errors30d).toBe(28)
    expect(healthFailureView(data, 'all').errorRows).toHaveLength(2)
  })

  it('labels the two classes', () => {
    expect(healthFailureKindLabel('fix')).toBe('Pede correção')
    expect(healthFailureKindLabel('expected')).toBe('Validação ou senha')
  })
})
