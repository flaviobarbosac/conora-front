/** @vitest-environment happy-dom */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../theme/ThemeProvider'
import { RegisterPage } from './RegisterPage'

const register = vi.hoisted(() => vi.fn())
const acceptSession = vi.hoisted(() => vi.fn())
const signupDelivery = vi.hoisted(() => vi.fn())
const verifyEmail = vi.hoisted(() => vi.fn())

vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({
    session: null,
    register,
    acceptSession,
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
      verifyEmail,
    },
  }
})

const sentMessage =
  'Enviamos um e-mail de validação para ana@example.com. Abra a mensagem e clique no link em até 7 dias para criar sua conta.'

describe('RegisterPage mailbox full', () => {
  beforeEach(() => {
    cleanup()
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

const whatsAppSent =
  'Enviamos uma mensagem no WhatsApp +5527999990000. Digite o código de 6 dígitos. Ele vale 7 dias.'

describe('RegisterPage WhatsApp code', () => {
  beforeEach(() => {
    cleanup()
    register.mockReset()
    acceptSession.mockReset()
    verifyEmail.mockReset()
    register.mockRejectedValue(new Error(whatsAppSent))
    verifyEmail.mockResolvedValue({
      accessToken: 'access',
      refreshToken: 'refresh',
      email: 'ana@example.com',
      userId: 'user-1',
    })
  })

  it('asks for the 6-digit code and only then accepts the session', async () => {
    render(
      <ThemeProvider>
        <MemoryRouter>
          <RegisterPage />
        </MemoryRouter>
      </ThemeProvider>,
    )

    fireEvent.click(screen.getByRole('radio', { name: 'WhatsApp' }))
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Ana' } })
    fireEvent.change(screen.getByLabelText('E-mail', { selector: 'input[type="email"]' }), {
      target: { value: 'ana@example.com' },
    })
    fireEvent.change(screen.getByLabelText('CPF'), { target: { value: '52998224725' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha1234' } })
    fireEvent.change(screen.getByLabelText('Confirmar senha'), { target: { value: 'senha1234' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'WhatsApp' }), { target: { value: '27999990000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByRole('heading', { name: 'Código do WhatsApp' })).toBeTruthy()
    expect(acceptSession).not.toHaveBeenCalled()

    const boxes = screen.getAllByLabelText(/Dígito/)
    expect(boxes).toHaveLength(6)
    '967227'.split('').forEach((digit, index) => {
      fireEvent.change(boxes[index], { target: { value: digit } })
    })

    await waitFor(() => {
      expect(verifyEmail).toHaveBeenCalledWith('967227')
    })
    expect(acceptSession).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user-1', email: 'ana@example.com' }),
    )
  })
})
