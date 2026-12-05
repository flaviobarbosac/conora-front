export type ConsoleSectionId =
  | 'metodo'
  | 'engajamento'
  | 'tendencias'
  | 'saude'
  | 'feedback'
  | 'abandonamento'
  | 'jornada-tipos'
  | 'mapa'
  | 'usuarios'
  | 'comunicacao'

export type ConsoleNavItem = {
  id: ConsoleSectionId
  to: string
  label: string
  purpose: string
}

/** Console areas grouped by operator goal — not by chart type. */
export const CONSOLE_NAV: ReadonlyArray<ConsoleNavItem> = [
  {
    id: 'metodo',
    to: '/console/metodo',
    label: 'Método raio-X',
    purpose: 'Quem está no caminho do orçamento e do teto.',
  },
  {
    id: 'engajamento',
    to: '/console/engajamento',
    label: 'Engajamento',
    purpose: 'Quem usa o app e o que toca.',
  },
  {
    id: 'tendencias',
    to: '/console/tendencias',
    label: 'Tendências',
    purpose: 'Evolução mês a mês.',
  },
  {
    id: 'saude',
    to: '/console/saude',
    label: 'Saúde',
    purpose: 'Falhas da API.',
  },
  {
    id: 'feedback',
    to: '/console/feedback',
    label: 'Feedback',
    purpose: 'Ouvir e responder usuários.',
  },
  {
    id: 'abandonamento',
    to: '/console/abandonamento',
    label: 'Abandono',
    purpose: 'Quem entra no grátis, onde para e se registra.',
  },
  {
    id: 'jornada-tipos',
    to: '/console/jornada-tipos',
    label: 'Tipos de jornada',
    purpose: 'Seis jornadas pré-definidas (J0–J5) lado a lado.',
  },
  {
    id: 'mapa',
    to: '/console/mapa',
    label: 'Mapa de usuários',
    purpose: 'Mapa com um pin por usuário.',
  },
  {
    id: 'usuarios',
    to: '/console/usuarios',
    label: 'Usuários',
    purpose: 'Quem tem cadastro, do mais recente ao mais antigo.',
  },
  {
    id: 'comunicacao',
    to: '/console/comunicacao',
    label: 'Comunicação',
    purpose: 'E-mails do produto e disparo de WhatsApp das lives.',
  },
]
