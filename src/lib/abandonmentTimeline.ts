export type TimelineStep = {
  at: string
  kind: string
  path: string | null
}

const SCREENS: ReadonlyArray<readonly [string, string]> = [
  ['/lancamentos', 'Lançamentos'],
  ['/raio-x', 'Raio-X'],
  ['/orcamento', 'Orçamento'],
  ['/onboarding', 'Onboarding'],
  ['/contas', 'Contas'],
  ['/cartoes', 'Cartões'],
  ['/projetos', 'Projetos'],
  ['/diagnostico', 'Diagnóstico'],
  ['/categorias', 'Categorias'],
  ['/plano', 'Planos'],
  ['/perfil', 'Perfil'],
  ['/membros', 'Grupo'],
  ['/mes', 'Mês'],
  ['/console', 'Console'],
  ['/importar', 'Importar'],
  ['/relatorios', 'Relatórios'],
  ['/configuracoes', 'Configurações'],
  ['/', 'Início'],
]

const ACTIONS: Record<string, string> = {
  Navigate: 'Navegou',
  Login: 'Entrou',
  Register: 'Cadastrou',
  EntryCreated: 'Lançamento',
  EntryUpdated: 'Lançamento alterado',
  EntryDeleted: 'Lançamento excluído',
  WhatsAppEntryCreated: 'Lançamento pelo WhatsApp',
  MonthClosed: 'Mês fechado',
  MonthReopened: 'Mês reaberto',
  CardPurchaseCreated: 'Compra no cartão',
  CardPurchaseRefunded: 'Estorno no cartão',
  CardInvoicePaid: 'Fatura paga',
  ImportCommitted: 'Importação concluída',
  ImportDiscarded: 'Importação descartada',
  ReceiptIntakeCreated: 'Recibo enviado',
  ReceiptClassified: 'Recibo classificado',
  ReceiptConfirmed: 'Recibo confirmado',
  BudgetBoletoConfirmed: 'Boleto no orçamento',
  IncomeSourceCreated: 'Renda cadastrada',
  IncomeSourceUpdated: 'Renda alterada',
  FamilyInviteSent: 'Convite enviado',
  FamilyInviteAccepted: 'Convite aceito',
  PlanSubscribedFromStore: 'Assinatura',
  PlanEndedFromStore: 'Assinatura encerrada',
  EmailVerified: 'E-mail confirmado',
  UserCreated: 'Conta criada',
  UserRegistered: 'Cadastrou',
  WhatsAppLinked: 'WhatsApp ligado',
  PushTokenRegistered: 'Notificação ativada',
}

export function screenName(path: string | null): string {
  if (!path) return 'Sem tela'
  const clean = path.replace(/^\/app(?=\/|$)/, '') || '/'
  const hit = SCREENS.find(([prefix]) =>
    prefix === '/' ? clean === '/' : clean === prefix || clean.startsWith(`${prefix}/`),
  )
  return hit?.[1] ?? clean
}

function actionLabel(kind: string): string {
  if (kind.startsWith('Video:')) {
    const issue = kind.split(':')[1]
    if (issue === 'stall') return 'Vídeo travou'
    if (issue === 'yt153') return 'Vídeo bloqueado'
    if (issue === 'proxy') return 'Vídeo sem proxy'
    if (issue === 'noplay') return 'Vídeo não iniciou'
    return 'Vídeo'
  }
  return ACTIONS[kind] ?? kind
}

/** One line of the abandonment timeline: action, and the screen when the step has a path. */
export function timelineLine(step: Pick<TimelineStep, 'kind' | 'path'>): string {
  const action = actionLabel(step.kind)
  if (!step.path) return action
  return `${action} · ${screenName(step.path)}`
}
