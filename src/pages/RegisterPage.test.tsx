/** @vitest-environment happy-dom */
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../theme/ThemeProvider'
import { RegisterPage } from './RegisterPage'

const register = vi.hoisted(() => vi.fn())
const signupDelivery = vi.hoisted(() => vi.fn())

vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({
    session: null,
    register,
    registerGoogle: vi.fn(),
    registerApple: vi.fn(),
  }),
}))

vi.mock('../auth/google', () => ({
  requestGoogleIdToken: vi.fn(),
}))

vi.mock('../auth/apple', () => ({
  appleSignInAvailable: () => false,
  requestAppleIdentityToken: vi.fn(),
}))

vi.mock('../lib/confirm', () => ({
  confirmInfo: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('../api/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/client')>()
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      signupDelivery,
    },
  }
})

const sentMessage =
  'Enviamos um e-mail de validação para ana@example.com. Abra a mensagem e clique no link em até 7 dias para criar sua conta.'

describe('RegisterPage mailbox full', () => {
  beforeEach(() => {
    register.mockReset()
    signupDelivery.mockReset()
    register.mockRejectedValue(new Error(sentMessage))
    signupDelivery.mockResolvedValue({
      code: 'mailbox-full',
      message: 'Não foi possível enviar o e-mail porque a caixa postal está cheia ou com problema.',
    })
  })

  it('shows the full-mailbox notice and WhatsApp send after a late bounce', async () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </ThemeProvider>,
    )

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByLabelText('E-mail', { selector: 'input[type="email"]' }), {
      target: { value: 'ana@example.com' },
    })
    fireEvent.change(screen.getByLabelText('CPF'), { target: { value: '52998224725' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha1234' } })
    fireEvent.change(screen.getByLabelText('Confirmar senha'), { target: { value: 'senha1234' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByRole('button', { name: 'Enviar pelo WhatsApp' })).toBeTruthy()
    expect(screen.getByText('A confirmação pode ir pelo WhatsApp.')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('caixa postal está cheia')
    expect(signupDelivery).toHaveBeenCalledWith('ana@example.com')
  })
})
