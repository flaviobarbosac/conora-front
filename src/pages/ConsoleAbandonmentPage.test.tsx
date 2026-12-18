/** @vitest-environment happy-dom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { JourneyAbandonmentRow } from '../api/finance'
import { ConsoleAbandonmentPage } from './ConsoleAbandonmentPage'

const abandonment = vi.hoisted(() => vi.fn())

vi.mock('../api/finance', () => ({
  consoleApi: { abandonment },
}))

function row(partial: Pick<JourneyAbandonmentRow, 'usuarioId' | 'name' | 'hasEntry'>): JourneyAbandonmentRow {
  return {
    email: `${partial.usuarioId}@example.com`,
    firstLoginAt: '2026-12-01T12:00:00Z',
    lastSeenAt: '2026-12-10T12:00:00Z',
    firstPath: '/',
    lastPath: '/orcamento',
    onboardingCompleted: true,
    pathTrail: ['/'],
    timeline: [{ at: '2026-12-10T12:00:00Z', kind: 'Navigate', path: '/orcamento' }],
    ...partial,
  }
}

const joao = row({ usuarioId: 'u1', name: 'João Souza', hasEntry: false })
const ana = row({ usuarioId: 'u2', name: 'Ana Lima', hasEntry: true })

function renderPage(search: string) {
  return render(
    <MemoryRouter initialEntries={[`/console/abandonamento${search}`]}>
      <ConsoleAbandonmentPage />
    </MemoryRouter>,
  )
}

describe('ConsoleAbandonmentPage filter', () => {
  beforeEach(() => {
    cleanup()
    abandonment.mockReset()
    abandonment.mockResolvedValue([joao, ana])
  })

  it('opens that person timeline when the user id is in the address', async () => {
    renderPage('?usuario=u1&nome=Jo%C3%A3o%20Souza')

    expect(await screen.findByText('João Souza')).toBeTruthy()
    expect(screen.queryByText('Ana Lima')).toBeNull()
    await waitFor(() => {
      expect(screen.getByText('João Souza').closest('details')?.open).toBe(true)
    })
    expect(screen.getByLabelText('Buscar por nome')).toHaveProperty('value', 'João Souza')
  })

  it('filters by name when there is no user id', async () => {
    renderPage('?nome=ana')

    expect(await screen.findByText('Ana Lima')).toBeTruthy()
    expect(screen.queryByText('João Souza')).toBeNull()
    expect(screen.getByText('Navegou · Orçamento')).toBeTruthy()
  })

  it('says when that person is outside the 30-day list', async () => {
    renderPage('?usuario=ausente&nome=Maria')

    expect(await screen.findByText('Essa pessoa não está na lista dos últimos 30 dias.')).toBeTruthy()
    expect(screen.queryByText('João Souza')).toBeNull()
  })

  it('drops the id filter when the name changes', async () => {
    renderPage('?usuario=u1&nome=Jo%C3%A3o%20Souza')
    await screen.findByText('João Souza')

    fireEvent.change(screen.getByLabelText('Buscar por nome'), { target: { value: 'ana' } })

    await waitFor(() => {
      expect(screen.getByText('Ana Lima')).toBeTruthy()
    })
    expect(screen.queryByText('João Souza')).toBeNull()
  })
})
