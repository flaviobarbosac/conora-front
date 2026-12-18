/** @vitest-environment happy-dom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConsoleErrorRow, ConsoleFailureClass, ConsoleKpis, ConsoleMetric } from '../api/finance'
import { ConsolePage } from './ConsolePage'

function metric(key: string, label: string, count: number): ConsoleMetric {
  return { key, label, count, base: count, percent: 100 }
}

function failure(kind: ConsoleFailureClass['kind'], title: string, count: number): ConsoleFailureClass {
  const status = kind === 'fix' ? 500 : 400
  const errorRow: ConsoleErrorRow = {
    day: '2026-12-18',
    statusCode: status,
    title,
    area: 'Acesso',
    count,
    kind,
  }
  return {
    kind,
    errors7d: count,
    errors30d: count + 5,
    errorDays: [metric(`${kind}-day`, '18/12', count)],
    errorsByStatus: [metric(String(status), `${status} ${title}`, count)],
    errorsByArea: [metric(kind, 'Acesso', count)],
    errorRows: [errorRow],
  }
}

const fix = failure('fix', 'Erro interno', 3)
const expected = failure('expected', 'Requisição inválida', 11)

const kpis: ConsoleKpis = {
  generatedAtUtc: '2026-12-18T00:00:00Z',
  competenceYm: '2026-12',
  previousCompetenceYm: '2026-11',
  accounts: 4,
  active1d: 0,
  active7d: 0,
  active30d: 0,
  errors7d: 14,
  errors30d: 24,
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
  errorDays: [metric('all-day', '18/12', 14)],
  errorsByStatus: [metric('500', '500 Erro interno', 3), metric('400', '400 Requisição inválida', 11)],
  errorsByArea: [metric('auth', 'Acesso', 14)],
  errorRows: [...fix.errorRows, ...expected.errorRows],
  months: [],
  failureClasses: [fix, expected],
  trialUsers: 0,
  payingUsers: 0,
  grantedUsers: 0,
  expiredUsers: 0,
  lapsedUsers: 0,
  blockedUsers: 0,
}

vi.mock('../api/finance', () => ({
  consoleApi: {
    kpis: () => Promise.resolve(kpis),
  },
}))

function stat(label: string): string {
  const node = screen.getByText(label)
  const card = node.closest('div')
  return card?.querySelector('strong')?.textContent ?? ''
}

describe('Saúde', () => {
  afterEach(() => cleanup())

  it('abre o detalhe só no que pede correção e o filtro troca a análise', async () => {
    render(<ConsolePage section="saude" />)

    expect(await screen.findByRole('button', { name: 'Só correção', pressed: true })).toBeTruthy()
    expect(stat('Erros em 7 dias')).toBe('3')
    expect(stat('Erros em 30 dias')).toBe('8')
    expect(screen.getAllByText('500 Erro interno').length).toBeGreaterThan(0)
    expect(screen.queryAllByText('400 Requisição inválida')).toHaveLength(0)
    expect(screen.getByText('Pede correção')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Só validação ou senha' }))

    expect(stat('Erros em 7 dias')).toBe('11')
    expect(stat('Erros em 30 dias')).toBe('16')
    expect(screen.getAllByText('400 Requisição inválida').length).toBeGreaterThan(0)
    expect(screen.queryAllByText('500 Erro interno')).toHaveLength(0)
    expect(screen.getByText('Validação ou senha')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Todos' }))

    expect(stat('Erros em 7 dias')).toBe('14')
    expect(stat('Erros em 30 dias')).toBe('24')
    expect(screen.getAllByText('500 Erro interno').length).toBeGreaterThan(0)
    expect(screen.getAllByText('400 Requisição inválida').length).toBeGreaterThan(0)
  })
})
