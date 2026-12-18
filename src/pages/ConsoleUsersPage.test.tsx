/** @vitest-environment happy-dom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConsoleUserAccess } from '../api/finance'
import { ConsoleUsersPage } from './ConsoleUsersPage'

const listUsers = vi.hoisted(() => vi.fn())

vi.mock('../api/finance', () => ({
  consoleApi: { listUsers },
}))

const user: ConsoleUserAccess = {
  id: 'u1',
  name: 'João Souza',
  email: 'joao@example.com',
  trialEndsAtUtc: null,
  complimentaryIndefinite: false,
  complimentaryUntilUtc: null,
  createdAt: '2026-01-01',
  plan: 'Gratuito',
  inTrial: true,
  tastingEndsAt: '2026-01-15',
  sharedMonths: [],
  phone: null,
  municipio: null,
  uf: null,
}

function LocationProbe() {
  const location = useLocation()
  return <p>{`${location.pathname}${location.search}`}</p>
}

describe('ConsoleUsersPage abandonment action', () => {
  beforeEach(() => {
    cleanup()
    listUsers.mockReset()
    listUsers.mockResolvedValue([user])
  })

  it('opens Abandono already filtered by that person', async () => {
    render(
      <MemoryRouter initialEntries={['/console/usuarios']}>
        <Routes>
          <Route path="/console/usuarios" element={<ConsoleUsersPage />} />
          <Route path="/console/abandonamento" element={<LocationProbe />} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Ações de João Souza' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Abandono-timeline' }))

    expect(await screen.findByText('/console/abandonamento?usuario=u1&nome=Jo%C3%A3o+Souza')).toBeTruthy()
  })
})
