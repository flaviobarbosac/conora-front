import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  familyApi,
  lgpdApi,
  monthsApi,
  planApi,
  pushApi,
  type DeleteAccountInput,
  type UserPreferencesInput,
} from '../api/finance'
import { appleSignInAvailable, requestAppleRevocationGrant } from '../auth/apple'
import { useAuth } from '../auth/AuthProvider'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/Button'
import { DeleteIconButton } from '../components/ui/DeleteIconButton'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { CheckboxField } from '../components/ui/CheckboxField'
import { Field } from '../components/ui/Field'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { useRegisterDirty } from '../hooks/useUnsavedChanges'
import { usePlanAccess } from '../hooks/usePlanAccess'
import { confirmDestructive } from '../lib/confirm'
import { formatCompetence, formatDate, todayInput } from '../lib/format'
import { planSummary } from '../lib/planAccess'
import { showSaveToast } from '../lib/saveToast'
import { useTheme } from '../theme/ThemeProvider'
import pageStyles from './pageStyles'
import settingsStyles from './settings/settings.module.css'
import { WhatsAppSection } from './settings/WhatsAppSection'

const styles = { ...pageStyles, ...settingsStyles }

type PrefDraft = Omit<UserPreferencesInput, 'themeId'>

function fromProfile(
  quietMode: boolean,
  emailsEnabled: boolean,
  whatsAppNoticesEnabled: boolean,
  reserveTargetMonths: number,
  monthCloseDay: number,
  includeAbsoluteValuesInRetrospective: boolean,
  voiceEntryConfirm: boolean,
  voiceEnabled: boolean,
  spendingTickerEnabled: boolean,
  budgetAlertPercent: number,
  photoEvolutionEnabled: boolean,
  homeJourneyTimelineEnabled: boolean,
  dailyReminderHour: number,
  pushDailyReminderEnabled: boolean,
  pushSummariesEnabled: boolean,
  pushTipsEnabled: boolean,
  pushNewsEnabled: boolean,
): PrefDraft {
  return {
    quietMode,
    emailsEnabled,
    whatsAppNoticesEnabled,
    reserveTargetMonths,
    monthCloseDay,
    includeAbsoluteValuesInRetrospective,
    voiceEntryConfirm,
    voiceEnabled,
    spendingTickerEnabled,
    budgetAlertPercent,
    photoEvolutionEnabled,
    homeJourneyTimelineEnabled,
    dailyReminderHour,
    pushDailyReminderEnabled,
    pushSummariesEnabled,
    pushTipsEnabled,
    pushNewsEnabled,
  }
}

export function SettingsPage() {
  const { theme } = useTheme()
  const { logout } = useAuth()
  const { plan: accessPlan } = usePlanAccess()
  const profile = useLoad(() => familyApi.profile(), [])
  const plan = useLoad(() => planApi.get(), [])
  const exportOnlyUntil = accessPlan?.exportOnlyUntil
  const exportOnly = Boolean(exportOnlyUntil && new Date(exportOnlyUntil).getTime() > Date.now())
  const [searchParams] = useSearchParams()
  const highlightRestart = searchParams.has('recomeçar') || searchParams.has('recomecar')
  const savePrefs = useAction()
  const privacy = useAction()
  const share = useAction()
  const savedMonths = useLoad(() => monthsApi.shared(), [])
  const [shareYm, setShareYm] = useState(() => todayInput().slice(0, 7))
  const [pending, setPending] = useState<string[]>([])
  const [draft, setDraft] = useState<PrefDraft | null>(null)
  const [saved, setSaved] = useState<PrefDraft | null>(null)
  const dirty = Boolean(draft && saved && JSON.stringify(draft) !== JSON.stringify(saved))
  useRegisterDirty('settings-form', dirty)

  useEffect(() => {
    if (!highlightRestart) return
    document.getElementById('settings-restart-zero')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [highlightRestart, draft])

  useEffect(() => {
    if (!profile.data) return
    const next = fromProfile(
      profile.data.quietMode,
      profile.data.emailsEnabled !== false,
      profile.data.whatsAppNoticesEnabled !== false,
      profile.data.reserveTargetMonths,
      profile.data.monthCloseDay,
      profile.data.includeAbsoluteValuesInRetrospective,
      profile.data.voiceEntryConfirm !== false,
      profile.data.voiceEnabled === true,
      profile.data.spendingTickerEnabled === true,
      profile.data.budgetAlertPercent ?? 70,
      profile.data.photoEvolutionEnabled !== false,
      profile.data.homeJourneyTimelineEnabled !== false,
      profile.data.dailyReminderHour ?? 18,
      profile.data.pushDailyReminderEnabled !== false,
      profile.data.pushSummariesEnabled !== false,
      profile.data.pushTipsEnabled !== false,
      profile.data.pushNewsEnabled !== false,
    )
    setDraft(next)
    setSaved(next)
  }, [profile.data])

  function patch(partial: Partial<PrefDraft>) {
    setDraft((current) => (current ? { ...current, ...partial } : current))
  }

  function onCancel() {
    if (saved) {
      setDraft(saved)
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    if (!draft) return
    const ok = await savePrefs.run(() =>
      familyApi.updatePreferences({
        themeId: theme,
        quietMode: draft.quietMode,
        emailsEnabled: draft.emailsEnabled,
        whatsAppNoticesEnabled: draft.whatsAppNoticesEnabled,
        reserveTargetMonths: draft.reserveTargetMonths,
        monthCloseDay: draft.monthCloseDay,
        includeAbsoluteValuesInRetrospective: draft.includeAbsoluteValuesInRetrospective,
        voiceEntryConfirm: draft.voiceEntryConfirm,
        voiceEnabled: draft.voiceEnabled === true,
        spendingTickerEnabled: draft.spendingTickerEnabled === true,
        budgetAlertPercent: draft.budgetAlertPercent,
        photoEvolutionEnabled: draft.photoEvolutionEnabled,
        homeJourneyTimelineEnabled: draft.homeJourneyTimelineEnabled,
        dailyReminderHour: draft.dailyReminderHour ?? 18,
        pushDailyReminderEnabled: draft.pushDailyReminderEnabled !== false,
        pushSummariesEnabled: draft.pushSummariesEnabled !== false,
        pushTipsEnabled: draft.pushTipsEnabled !== false,
        pushNewsEnabled: draft.pushNewsEnabled !== false,
      }),
    )
    if (!ok) return
    setSaved(draft)
    showSaveToast('Configurações salvas.')
    profile.reload()
    window.dispatchEvent(new Event('conora:profile-changed'))
  }

  const sharedNow = savedMonths.data ?? []
  const months = [...new Set([...sharedNow, ...pending])].sort()

  function addShareMonth() {
    if (!/^\d{4}-\d{2}$/.test(shareYm)) {
      share.setError('Escolha o mês e o ano.')
      return
    }
    if (shareYm > todayInput().slice(0, 7)) {
      share.setError('Escolha um mês até o atual.')
      return
    }
    if (months.includes(shareYm)) {
      share.setError(null)
      return
    }
    setPending((current) => [...current, shareYm])
    share.setError(null)
  }

  async function shareMonth(event: FormEvent) {
    event.preventDefault()
    if (pending.length === 0) {
      share.setError('Adicione ao menos um mês.')
      return
    }
    const picked = [...pending]
    const ok = await share.run(async () => {
      for (const ym of picked) {
        await monthsApi.share(ym)
      }
    })
    if (ok) {
      setPending([])
      savedMonths.reload()
      showSaveToast(picked.length === 1 ? 'Mês compartilhado.' : 'Meses compartilhados.')
    }
  }

  async function removeShareMonth(ym: string) {
    const confirmed = await confirmDestructive(
      `Tirar ${formatCompetence(ym)} dos meses compartilhados?`,
      { title: 'Tirar mês', confirmLabel: 'Tirar' },
    )
    if (!confirmed) return
    if (sharedNow.includes(ym)) {
      const ok = await share.run(() => monthsApi.unshare(ym))
      if (ok) savedMonths.reload()
      return
    }
    setPending((current) => current.filter((item) => item !== ym))
  }

  async function exportData() {
    const ok = await privacy.run(() => lgpdApi.exportData())
    if (ok) {
      showSaveToast(
        'A exportação será agendada e estará disponível pra você daqui a 24 horas.',
        5000,
      )
    }
  }

  async function deleteAccount() {
    const confirmed = await confirmDestructive(
      'Excluir sua conta remove o acesso ao app. Registros com obrigação fiscal podem ser retidos por até 5 anos. Continuar?',
      { title: 'Excluir conta' },
    )
    if (!confirmed) return
    const body = await appleRevocationBody()
    if (await privacy.run(() => lgpdApi.deleteAccount(body))) {
      await logout()
    }
  }

  // Accounts linked to Apple confirm with Apple once more so the backend can revoke the grant.
  async function appleRevocationBody(): Promise<DeleteAccountInput | undefined> {
    if (!profile.data?.hasAppleLogin || !appleSignInAvailable()) return undefined
    try {
      return await requestAppleRevocationGrant()
    } catch {
      return undefined
    }
  }

  return (
    <div className={styles.page}>
      <PageHeader title="Configurações" />
      <ErrorText message={profile.error ?? plan.error ?? savePrefs.error ?? privacy.error ?? share.error ?? savedMonths.error} />
      {profile.loading && !profile.data ? <Loading /> : null}

      {draft ? (
        <form
          id="settings-prefs"
          className={`${styles.form} ${styles.settingsForm}`}
          onSubmit={(event) => void onSave(event)}
        >
          <details className={`${styles.section} ${settingsStyles.accordion}`} id="ritmo">
            <summary>
              <strong>Ritmo</strong>
              <span>Modo discreto, e-mails, reserva, fechamento e voz.</span>
            </summary>
            <div className={settingsStyles.accordionBody}>
            <CheckboxField
              label="Modo discreto"
              name="quietMode"
              checked={draft.quietMode}
              onChange={(event) => patch({ quietMode: event.target.checked })}
              description="Desligado: mostra jornadas e celebrações. Ligado: mostra só números."
            />
            <fieldset className={settingsStyles.commBox}>
              <legend>Comunicação</legend>
              <CheckboxField
                label="Autorizar recebimento de e-mails"
                name="emailsEnabled"
                checked={draft.emailsEnabled}
                onChange={(event) => patch({ emailsEnabled: event.target.checked })}
              />
              <CheckboxField
                label="Autorizar recebimento de mensagens via WhatsApp"
                name="whatsAppNoticesEnabled"
                checked={draft.whatsAppNoticesEnabled !== false}
                onChange={(event) => patch({ whatsAppNoticesEnabled: event.target.checked })}
              />
            </fieldset>
            <fieldset className={settingsStyles.commBox}>
              <legend>Avisos no celular</legend>
              <Field
                className={settingsStyles.shortNumber}
                label="Horário do lembrete diário"
                name="dailyReminderHour"
                type="number"
                min={8}
                max={20}
                value={draft.dailyReminderHour ?? 18}
                onChange={(event) =>
                  patch({ dailyReminderHour: Number(event.target.value) || 18 })
                }
                hint="Entre 8h e 20h. Padrão 18h."
              />
              <CheckboxField
                label="Lembrete diário pra lançar"
                name="pushDailyReminderEnabled"
                checked={draft.pushDailyReminderEnabled !== false}
                onChange={(event) => patch({ pushDailyReminderEnabled: event.target.checked })}
              />
              <CheckboxField
                label="Resumos da semana e do mês"
                name="pushSummariesEnabled"
                checked={draft.pushSummariesEnabled !== false}
                onChange={(event) => patch({ pushSummariesEnabled: event.target.checked })}
              />
              <CheckboxField
                label="Dicas da jornada"
                name="pushTipsEnabled"
                checked={draft.pushTipsEnabled !== false}
                onChange={(event) => patch({ pushTipsEnabled: event.target.checked })}
              />
              <CheckboxField
                label="Novidades e marcos"
                name="pushNewsEnabled"
                checked={draft.pushNewsEnabled !== false}
                onChange={(event) => patch({ pushNewsEnabled: event.target.checked })}
              />
              <Button
                id="settings-push-register"
                type="button"
                variant="secondary"
                disabled={savePrefs.busy || privacy.busy}
                onClick={() => {
                  void (async () => {
                    showSaveToast('Ativando avisos…', 5000)
                    const { ensurePushRegistration } = await import('../lib/pushNotifications')
                    // Hard ceiling so the button never "disappears" without a final message
                    // (iOS hung when ConoraPush was missing from packageClassList).
                    const result = await Promise.race([
                      ensurePushRegistration(),
                      new Promise<'failed'>((resolve) => {
                        window.setTimeout(() => resolve('failed'), 20_000)
                      }),
                    ])
                    if (result === 'registered') {
                      showSaveToast('Avisos ativados neste aparelho.', 4000)
                      return
                    }
                    if (result === 'denied') {
                      showSaveToast(
                        'O celular não liberou avisos. Se não apareceu o pedido do sistema, force fechar o Conora e toque de novo. No Android 13+, aceite a permissão de notificações.',
                        6000,
                      )
                      return
                    }
                    if (result === 'skipped') {
                      showSaveToast('Só funciona no app do celular.', 4000)
                      return
                    }
                    showSaveToast(
                      'Não deu para registrar o aparelho nos avisos. Atualize o app de teste, force fechar, toque de novo e aceite o pedido do sistema se aparecer.',
                      7000,
                    )
                  })()
                }}
              >
                Ativar avisos neste aparelho
              </Button>
              <Button
                id="settings-restart-zero"
                type="button"
                variant={highlightRestart ? 'primary' : 'secondary'}
                onClick={() => {
                  void privacy.run(async () => {
                    await pushApi.restartFromZero()
                    showSaveToast('Recomeçou do zero. A sequência conta a partir de agora.')
                    profile.reload()
                  })
                }}
              >
                Recomeçar do zero
              </Button>
              <p className={styles.muted}>
                Não apaga lançamentos. Só marca a data de volta e a sequência começa de novo.
              </p>
            </fieldset>
            <Field
              className={settingsStyles.shortNumber}
              label="Meta da reserva (meses)"
              name="reserveTargetMonths"
              type="number"
              inputMode="numeric"
              min={1}
              max={24}
              step={1}
              value={String(draft.reserveTargetMonths)}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '')
                patch({ reserveTargetMonths: digits ? Number(digits) : 0 })
              }}
              onBlur={() => {
                const value = Math.min(24, Math.max(1, draft.reserveTargetMonths || 6))
                patch({ reserveTargetMonths: value })
              }}
              hint="Padrão: 6 meses de despesas essenciais"
            />
            <Field
              className={settingsStyles.shortNumber}
              label="Dia de fechamento do mês"
              name="monthCloseDay"
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              step={1}
              value={String(draft.monthCloseDay)}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '')
                patch({ monthCloseDay: digits ? Number(digits) : 0 })
              }}
              onBlur={() => {
                const value = Math.min(31, Math.max(1, draft.monthCloseDay || 1))
                patch({ monthCloseDay: value })
              }}
              hint="Dia da competência (1 a 31). Separado do dia de fechamento do cartão."
            />
            <Field
              className={settingsStyles.shortNumber}
              label="Alerta de atenção do orçamento (%)"
              name="budgetAlertPercent"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              step={1}
              value={String(draft.budgetAlertPercent ?? 70)}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '')
                patch({ budgetAlertPercent: digits ? Number(digits) : 0 })
              }}
              onBlur={() => {
                const value = Math.min(99, Math.max(1, draft.budgetAlertPercent || 70))
                patch({ budgetAlertPercent: value })
              }}
              hint="Amarelo desse percentual até 99%. Em 100% o aviso é Limite atingido. Acima de 100% fica vermelho."
            />
            <CheckboxField
              label="Evolução das fotos do Ian e da Clara"
              name="photoEvolutionEnabled"
              checked={draft.photoEvolutionEnabled !== false}
              onChange={(event) => patch({ photoEvolutionEnabled: event.target.checked })}
              description="Ligado: foto e voz seguem os marcos. Desligado: ficam nos 30 anos."
            />
            <CheckboxField
              label="Mostrar a Jornada Raio X na tela inicial"
              name="homeJourneyTimelineEnabled"
              checked={draft.homeJourneyTimelineEnabled !== false}
              onChange={(event) => patch({ homeJourneyTimelineEnabled: event.target.checked })}
              description="Desligado fecha a jornada de vez, neste aparelho e nos outros. Para só esconder, com um botão para abrir de novo, use Esconder na tela inicial."
            />
            <CheckboxField
              label="Voz no Conora"
              name="voiceEnabled"
              checked={draft.voiceEnabled === true}
              onChange={(event) => patch({ voiceEnabled: event.target.checked })}
              description="Ligado: arco de voz no Início e conversa com o Ian ou a Clara. Desligado: sem microfone. Nasce desligada."
            />
            <CheckboxField
              label="Faixa de gastos no Início"
              name="spendingTickerEnabled"
              checked={draft.spendingTickerEnabled === true}
              onChange={(event) => patch({ spendingTickerEnabled: event.target.checked })}
              description="Ligado: a faixa com o percentual das categorias fica no Início o tempo todo. Desligado: a faixa não aparece. Nasce desligada."
            />
            {draft.voiceEnabled === true ? (
              <CheckboxField
                label="Confirmar lançamento por voz"
                name="voiceEntryConfirm"
                checked={draft.voiceEntryConfirm !== false}
                onChange={(event) => patch({ voiceEntryConfirm: event.target.checked })}
                description="Ligado: o Ian ou a Clara confirma o lançamento antes de gravar. Desligado: o lançamento entra direto."
              />
            ) : null}
            </div>
          </details>

          <details className={`${styles.section} ${settingsStyles.accordion}`} id="retrospectiva">
            <summary>
              <strong>Retrospectiva</strong>
              <span>Valores ou só percentuais.</span>
            </summary>
            <div className={settingsStyles.accordionBody}>
            <CheckboxField
              label="Incluir valores absolutos"
              name="includeValues"
              checked={draft.includeAbsoluteValuesInRetrospective}
              onChange={(event) => patch({ includeAbsoluteValuesInRetrospective: event.target.checked })}
              description="Ligado: mostra valores. Desligado: só percentuais e marcos."
            />
            </div>
          </details>
        </form>
      ) : null}

      <details className={`${styles.section} ${settingsStyles.accordion}`} id="whatsapp">
        <summary>
          <strong>WhatsApp</strong>
          <span>Vínculo do celular e conversa.</span>
        </summary>
        <div className={settingsStyles.accordionBody}>
          <WhatsAppSection framed={false} />
        </div>
      </details>

      <details className={`${styles.section} ${settingsStyles.accordion}`} id="conta">
        <summary>
          <strong>Conta</strong>
          <span>Plano, perfil, exportar e excluir.</span>
        </summary>
        <div className={settingsStyles.accordionBody}>
        <div className={styles.accountLinks}>
          <Link to="/novidades" className={styles.accountLink}>
            <strong>Novidades</strong>
            <span>O que entrou em cada versão.</span>
          </Link>
          <Link to="/plano" className={styles.accountLink}>
            <strong>Plano</strong>
            <span>{planSummary(plan.data)}</span>
          </Link>
          <Link to="/perfil" className={styles.accountLink}>
            <strong>Perfil</strong>
            <span>{profile.data?.name?.trim() || 'Sem nome'}</span>
            {profile.data?.email ? <span>{profile.data.email}</span> : null}
          </Link>
        </div>
        <p className={styles.muted}>
          Baixe uma cópia dos seus dados ou exclua sua conta. Exportar e excluir são ações separadas: dá para
          excluir sem exportar. O aceite ciente da LGPD é pedido só no pagamento de um plano pago.
        </p>
        {exportOnly ? (
          <p className={styles.muted} role="status">
            Sua compra na Hotmart foi cancelada. Até {formatDate(exportOnlyUntil)} você só pode exportar seus dados.
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button variant="secondary" disabled={privacy.busy} onClick={() => void exportData()}>
            Exportar meus dados
          </Button>
          <Button
            variant="danger"
            disabled={privacy.busy}
            onClick={() => void deleteAccount()}
          >
            Excluir minha conta
          </Button>
        </div>
        </div>
      </details>

      <details className={`${styles.section} ${settingsStyles.accordion}`} id="compartilhar-mes">
        <summary>
          <strong>Compartilhar mês</strong>
          <span>Meses para o acompanhamento.</span>
        </summary>
        <form className={settingsStyles.accordionBody} onSubmit={(event) => void shareMonth(event)}>
          <p className={styles.muted}>
            Ao compartilhar, os administradores do Conora passam a acompanhar somente os meses que você
            incluir aqui, para análise e assistência no programa raio-X, conforme o combinado com o seu
            consultor financeiro. Se você não contratou esse acompanhamento, não faça o compartilhamento.
          </p>
          <div className={settingsStyles.sharePick}>
            <Field
              label="Mês"
              name="shareYm"
              type="month"
              required
              max={todayInput().slice(0, 7)}
              value={shareYm}
              onChange={(event) => setShareYm(event.target.value)}
            />
            <Button type="button" variant="secondary" onClick={addShareMonth}>
              Adicionar mês
            </Button>
          </div>
          {months.length > 0 ? (
            <ul className={settingsStyles.shareList}>
              {months.map((ym) => (
                <li key={ym}>
                  <span>{formatCompetence(ym)}</span>
                  <DeleteIconButton
                    label={`Tirar ${formatCompetence(ym)}`}
                    onClick={() => void removeShareMonth(ym)}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>Nenhum mês na lista.</p>
          )}
          <div className={styles.formActions}>
            <Button type="submit" disabled={share.busy || pending.length === 0}>
              Compartilhar meses
            </Button>
          </div>
        </form>
      </details>

      <div className={styles.formActions}>
        <Button type="button" variant="secondary" disabled={!dirty || savePrefs.busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" form="settings-prefs" disabled={!dirty || savePrefs.busy}>
          Salvar
        </Button>
      </div>
    </div>
  )
}
