import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  consoleApi,
  type ConsoleEmailKind,
  type ConsoleManualWhatsAppTemplate,
  type ConsoleSendResult,
  type ConsoleUserAccess,
  type LiveBroadcastJob,
  type LiveBroadcastTemplate,
} from '../api/finance'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { MultiSelectCombo } from '../components/ui/MultiSelectCombo'
import { Select } from '../components/ui/Select'
import { TextArea } from '../components/ui/TextArea'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { confirmDestructive } from '../lib/confirm'
import {
  parseComunicacaoChannel,
  parseComunicacaoUserIds,
  parseWhatsAppGuide,
  SENDABLE_EMAIL_KEYS,
  type ComunicacaoChannel,
  type WhatsAppGuide,
} from '../lib/consoleComunicacao'
import {
  BROADCAST_ACCESS_GROUPS,
  LIVE_TEMPLATES,
  defaultScheduleLocal,
  formatScheduledLocal,
  liveJobStatusLabel,
  type BroadcastAccessGroup,
} from '../lib/liveBroadcast'
import { showSaveToast } from '../lib/saveToast'
import layout from './pageStyles'
import styles from './ConsoleComunicacaoPage.module.css'

function describeSend(result: ConsoleSendResult, label: string): { ok: boolean; text: string } {
  const sent = Number(result?.sent ?? 0)
  const failed = Number(result?.failed ?? 0)
  const reason = result?.detail?.trim()
  if (sent > 0 && failed === 0) {
    return { ok: true, text: reason ? `${label}: a Meta aceitou. ${reason}` : `${label}: a Meta aceitou ${sent}.` }
  }
  return { ok: false, text: reason || `${label}: a mensagem não saiu.` }
}

function resultToast(result: ConsoleSendResult, label: string) {
  const outcome = describeSend(result, label)
  if (!outcome.ok) throw new Error(outcome.text)
  showSaveToast(outcome.text, 6000)
}

function firstName(full: string | null | undefined): string {
  const clean = (full || '').trim()
  if (!clean) return 'você'
  const space = clean.indexOf(' ')
  return space < 0 ? clean : clean.slice(0, space)
}

/** Console: e-mail, WhatsApp (live + manual) and push to chosen people. */
export function ConsoleComunicacaoPage() {
  const [params] = useSearchParams()
  const [channel, setChannel] = useState<ComunicacaoChannel>(() => parseComunicacaoChannel(params.get('canal')))
  const [whatsGuide, setWhatsGuide] = useState<WhatsAppGuide>(() => parseWhatsAppGuide(params.get('guia')))
  const seedIds = useMemo(() => parseComunicacaoUserIds(params.get('usuarios')), [params])

  useEffect(() => {
    setChannel(parseComunicacaoChannel(params.get('canal')))
    setWhatsGuide(parseWhatsAppGuide(params.get('guia')))
  }, [params])

  return (
    <div className={`${layout.page} ${styles.page}`}>
      <header className={layout.header}>
        <div>
          <h1>Comunicação</h1>
          <p className={layout.muted}>
            E-mail, WhatsApp e notificação push para as pessoas que você escolher. O WhatsApp de live continua
            agendado; o envio manual e o push saem na hora.
          </p>
        </div>
      </header>

      <div className={styles.tabs} role="tablist" aria-label="Canal">
        <button
          type="button"
          role="tab"
          aria-selected={channel === 'email'}
          className={channel === 'email' ? styles.tabActive : styles.tab}
          onClick={() => setChannel('email')}
        >
          E-mail
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channel === 'whatsapp'}
          className={channel === 'whatsapp' ? styles.tabActive : styles.tab}
          onClick={() => setChannel('whatsapp')}
        >
          WhatsApp
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channel === 'push'}
          className={channel === 'push' ? styles.tabActive : styles.tab}
          onClick={() => setChannel('push')}
        >
          Notificação push
        </button>
      </div>

      {channel === 'email' ? <EmailSection seedIds={seedIds} /> : null}
      {channel === 'whatsapp' ? (
        <WhatsAppSection seedIds={seedIds} guide={whatsGuide} onGuideChange={setWhatsGuide} />
      ) : null}
      {channel === 'push' ? <PushSection seedIds={seedIds} /> : null}
    </div>
  )
}

function fold(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

function RecipientPicker({
  users,
  selected,
  onChange,
  label = 'Quem recebe',
  withName = false,
  withType = false,
  panel = false,
}: {
  users: ConsoleUserAccess[]
  selected: string[]
  onChange: (ids: string[]) => void
  label?: string
  withName?: boolean
  withType?: boolean
  panel?: boolean
}) {
  const [query, setQuery] = useState('')
  const [groups, setGroups] = useState<BroadcastAccessGroup[]>([])
  const [showAllTypes, setShowAllTypes] = useState(true)
  const byType = useMemo(() => {
    if (!panel) return users
    if (showAllTypes) return users
    if (groups.length === 0) return []
    return users.filter((user) => user.accessGroup != null && groups.includes(user.accessGroup))
  }, [users, panel, showAllTypes, groups])
  const visible = useMemo(() => {
    const name = fold(query.trim())
    const source = panel ? byType : users
    return source.filter((user) => {
      const haystack = fold(`${user.name || ''} ${user.email}`)
      const matchesName = !withName || name.length === 0 || haystack.includes(name)
      const matchesGroup =
        panel ||
        !withType ||
        groups.length === 0 ||
        (user.accessGroup != null && groups.includes(user.accessGroup))
      return matchesName && matchesGroup
    })
  }, [byType, users, query, groups, withName, withType, panel])
  const options = useMemo(
    () =>
      visible.map((user) => ({
        id: user.id,
        label: `${user.name || user.email} · ${user.email}`,
      })),
    [visible],
  )

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])
  }

  function toggleGroup(id: BroadcastAccessGroup) {
    setShowAllTypes(false)
    setGroups((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  function chooseAllTypes() {
    setShowAllTypes(true)
    setGroups([])
  }

  function markEveryType() {
    setShowAllTypes(false)
    setGroups(BROADCAST_ACCESS_GROUPS.map((item) => item.id))
  }

  function clearEveryType() {
    setShowAllTypes(false)
    setGroups([])
  }

  function selectVisible() {
    const ids = new Set(selected)
    for (const user of visible) ids.add(user.id)
    onChange([...ids])
  }

  const lookup = (
    <>
      {withName ? (
        <Field
          label="Buscar pessoa"
          name="recipientSearch"
          value={query}
          placeholder="Digite o nome"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      ) : null}
      {withType ? (
        <MultiSelectCombo
          label="Tipo"
          ariaLabel="Tipo de usuário"
          emptyLabel="Todos os tipos"
          options={BROADCAST_ACCESS_GROUPS}
          selected={groups}
          onToggle={toggleGroup}
        />
      ) : null}
    </>
  )

  const actions = (
    <div className={styles.recipientActions}>
      {withName || withType ? (
        <Button type="button" variant="secondary" disabled={visible.length === 0} onClick={selectVisible}>
          Selecionar estas
        </Button>
      ) : null}
      <Button type="button" variant="secondary" disabled={selected.length === 0} onClick={() => onChange([])}>
        Limpar usuários
      </Button>
    </div>
  )

  if (panel) {
    const nameQuery = query.trim()
    const emptyCopy = !showAllTypes && groups.length === 0
      ? 'Escolha um tipo à esquerda.'
      : nameQuery
        ? 'Nenhuma pessoa com esse nome neste tipo.'
        : 'Nenhuma pessoa nesse tipo.'
    return (
      <div className={styles.audienceSplit}>
        <fieldset className={styles.typePanel}>
          <legend>Tipo</legend>
          <ul className={styles.typeList}>
            <li>
              <label className={styles.typeRow}>
                <input type="checkbox" checked={showAllTypes} onChange={chooseAllTypes} />
                <span>Todos</span>
              </label>
            </li>
            {BROADCAST_ACCESS_GROUPS.map((item) => (
              <li key={item.id}>
                <label className={styles.typeRow}>
                  <input
                    type="checkbox"
                    checked={!showAllTypes && groups.includes(item.id)}
                    onChange={() => toggleGroup(item.id)}
                  />
                  <span>{item.label}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className={styles.recipientActions}>
            <Button type="button" variant="secondary" onClick={markEveryType}>
              Marcar todos
            </Button>
            <Button type="button" variant="secondary" onClick={clearEveryType}>
              Desmarcar todos
            </Button>
          </div>
        </fieldset>

        <fieldset className={styles.peoplePanel}>
          <legend>Quem recebe</legend>
          <Field
            label="Buscar pessoa"
            name="recipientSearch"
            value={query}
            placeholder="Nome neste tipo"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
          <p className={styles.audienceCount}>
            {visible.length} {visible.length === 1 ? 'pessoa' : 'pessoas'}
            {nameQuery ? ' com esse nome' : ''}
            {' · '}
            {selected.length} selecionada(s)
          </p>
          {visible.length === 0 ? (
            <p className={styles.audienceEmpty}>{emptyCopy}</p>
          ) : (
            <ul className={styles.personList} aria-label="Quem recebe">
              {visible.map((user) => {
                const checked = selected.includes(user.id)
                const typeLabel = BROADCAST_ACCESS_GROUPS.find((item) => item.id === user.accessGroup)?.label
                return (
                  <li key={user.id}>
                    <div
                      className={styles.personRow}
                      role="checkbox"
                      aria-checked={checked}
                      tabIndex={0}
                      onClick={() => toggle(user.id)}
                      onKeyDown={(event) => {
                        if (event.key === ' ' || event.key === 'Enter') {
                          event.preventDefault()
                          toggle(user.id)
                        }
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        readOnly
                        tabIndex={-1}
                        onClick={(event) => event.preventDefault()}
                      />
                      <span className={styles.personText}>
                        <span className={styles.personName}>{user.name || user.email}</span>
                        <span className={styles.personMeta}>
                          {user.email}
                          {typeLabel ? ` · ${typeLabel}` : ''}
                        </span>
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          <div className={styles.recipientActions}>
            <Button type="button" variant="secondary" disabled={visible.length === 0} onClick={selectVisible}>
              Selecionar estas
            </Button>
            <Button type="button" variant="secondary" disabled={selected.length === 0} onClick={() => onChange([])}>
              Limpar usuários
            </Button>
          </div>
        </fieldset>
      </div>
    )
  }

  return (
    <div className={styles.recipients}>
      {lookup}
      {withName || withType ? (
        <p className={styles.audienceCount}>{visible.length} pessoas neste filtro</p>
      ) : null}
      <MultiSelectCombo
        label={label}
        ariaLabel={label}
        emptyLabel="Pessoas"
        options={options}
        selected={selected}
        onToggle={toggle}
      />
      <p className={styles.audienceCount}>{selected.length} pessoa(s) selecionada(s)</p>
      {actions}
    </div>
  )
}

function EmailSection({ seedIds }: { seedIds: string[] }) {
  const list = useLoad(() => consoleApi.emails(), [])
  const users = useLoad(() => consoleApi.listUsers(), [])
  const save = useAction()
  const emails = list.data ?? []
  const rows = users.data ?? []
  const [key, setKey] = useState('')
  const [selected, setSelected] = useState<string[]>(seedIds)
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [previewSubject, setPreviewSubject] = useState('')
  const [html, setHtml] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (seedIds.length > 0) setSelected(seedIds)
  }, [seedIds])

  useEffect(() => {
    if (!key && emails.length > 0) setKey(emails[0].key)
  }, [emails, key])

  const sendable = key === 'personalizado' || SENDABLE_EMAIL_KEYS.has(key)
  const firstSelected = rows.find((user) => user.id === selected[0])

  async function preview() {
    if (!key) return
    setBusy(true)
    setError(null)
    try {
      if (key === 'personalizado') {
        if (!subject.trim() || !message.trim()) {
          setError('Informe assunto e mensagem para a prévia.')
          return
        }
        const result = await consoleApi.emailCustomPreview(
          subject.trim(),
          message.trim(),
          firstSelected?.name || 'você',
        )
        setPreviewSubject(result.subject)
        setHtml(result.html)
      } else {
        const result = await consoleApi.emailPreview(key)
        setPreviewSubject(result.subject)
        setHtml(result.html)
      }
    } catch {
      setError('Não foi possível abrir a prévia.')
    } finally {
      setBusy(false)
    }
  }

  async function onSend(event: FormEvent) {
    event.preventDefault()
    save.setError(null)
    if (!sendable) {
      save.setError('Este e-mail só pode ser visto na prévia.')
      return
    }
    if (selected.length === 0) {
      save.setError('Escolha ao menos uma pessoa.')
      return
    }
    if (key === 'personalizado' && (!subject.trim() || !message.trim())) {
      save.setError('Informe assunto e mensagem.')
      return
    }

    const confirmed = await confirmDestructive(
      `Enviar este e-mail para ${selected.length} pessoa(s)? Quem desligou o e-mail ou está na lista de rejeição é pulado.`,
      { title: 'Enviar e-mail', confirmLabel: 'Enviar', cancelLabel: 'Cancelar', danger: false },
    )
    if (!confirmed) return

    const ok = await save.run(async () => {
      const result = await consoleApi.sendEmail({
        key,
        userIds: selected,
        subject: key === 'personalizado' ? subject.trim() : undefined,
        message: key === 'personalizado' ? message.trim() : undefined,
      })
      resultToast(result, 'E-mail')
    })
    if (!ok) return
  }

  return (
    <section className={styles.section} aria-label="E-mail">
      <p className={layout.muted}>
        Quem entra recebe um e-mail por dia. Quem já está no Conora recebe os seis de uso, um atrás do outro. Dá
        para disparar só os e-mails seguros da lista e o personalizado.
      </p>

      <ErrorText message={list.error || users.error || save.error || error} />
      {(list.loading && !list.data) || (users.loading && !users.data) ? <Loading /> : null}

      {emails.length > 0 ? (
        <form className={styles.formWide} onSubmit={(event) => void onSend(event)}>
          <RecipientPicker users={rows} selected={selected} onChange={setSelected} withName withType panel />

          <Select
            label="E-mail"
            name="email"
            value={key}
            onChange={(event) => {
              setKey(event.target.value)
              setHtml(null)
            }}
          >
            {emails.map((item: ConsoleEmailKind) => (
              <option key={item.key} value={item.key}>
                {item.label}
                {SENDABLE_EMAIL_KEYS.has(item.key) ? '' : ' (só prévia)'}
              </option>
            ))}
            <option value="personalizado">Personalizado</option>
          </Select>

          {key === 'personalizado' ? (
            <>
              <p className={layout.muted}>
                Escreva só o recado. O Conora coloca “Olá {firstName(firstSelected?.name)},”, pula a linha, insere
                o texto e fecha no padrão dos outros e-mails (bordão, Central de Ajuda e rodapé).
              </p>
              <Field
                label="Assunto"
                name="customSubject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              />
              <TextArea
                label="Mensagem"
                name="customMessage"
                rows={6}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </>
          ) : null}

          <div className={layout.formActions}>
            <Button
              type="button"
              variant="secondary"
              disabled={!key || busy}
              onClick={() => void preview()}
            >
              {busy ? 'Abrindo…' : 'Ver prévia'}
            </Button>
            <Button type="submit" disabled={!sendable || selected.length === 0 || save.busy}>
              {save.busy ? 'Enviando…' : 'Enviar'}
            </Button>
          </div>
        </form>
      ) : null}

      {html ? (
        <div className={styles.preview}>
          <p className={styles.subject}>{previewSubject}</p>
          <iframe className={styles.frame} title="Prévia do e-mail" sandbox="" srcDoc={html} />
        </div>
      ) : null}
    </section>
  )
}

function WhatsAppSection({
  seedIds,
  guide,
  onGuideChange,
}: {
  seedIds: string[]
  guide: WhatsAppGuide
  onGuideChange: (value: WhatsAppGuide) => void
}) {
  return (
    <section className={styles.section} aria-label="WhatsApp">
      <div className={styles.subTabs} role="tablist" aria-label="WhatsApp">
        <button
          type="button"
          role="tab"
          aria-selected={guide === 'live'}
          className={guide === 'live' ? styles.tabActive : styles.tab}
          onClick={() => onGuideChange('live')}
        >
          Agendamento de Live
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={guide === 'manual'}
          className={guide === 'manual' ? styles.tabActive : styles.tab}
          onClick={() => onGuideChange('manual')}
        >
          Mensagens manuais
        </button>
      </div>
      {guide === 'live' ? <LiveSection seedIds={seedIds} /> : <ManualWhatsAppSection seedIds={seedIds} />}
    </section>
  )
}

function LiveSection({ seedIds }: { seedIds: string[] }) {
  const users = useLoad(() => consoleApi.listUsers(), [])
  const jobs = useLoad(() => consoleApi.listLiveJobs(), [])
  const save = useAction()
  const [selected, setSelected] = useState<string[]>(seedIds)
  const [templates, setTemplates] = useState<LiveBroadcastTemplate[]>(['convite'])
  const [liveName, setLiveName] = useState('')
  const [liveDate, setLiveDate] = useState('')
  const [liveTime, setLiveTime] = useState('')
  const [liveUrl, setLiveUrl] = useState('')
  const [scheduleAt, setScheduleAt] = useState(defaultScheduleLocal)

  const queue = jobs.data ?? []
  const rows = users.data ?? []

  useEffect(() => {
    if (seedIds.length > 0) setSelected(seedIds)
  }, [seedIds])

  const selectedTemplates = useMemo(
    () => LIVE_TEMPLATES.filter((item) => templates.includes(item.id)),
    [templates],
  )
  const needsDate = selectedTemplates.some((item) => item.needsDate)
  const needsTime = selectedTemplates.some((item) => item.needsTime)

  function toggleTemplate(id: LiveBroadcastTemplate) {
    setTemplates((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  async function onSchedule(event: FormEvent) {
    event.preventDefault()
    save.setError(null)
    if (selected.length === 0) {
      save.setError('Escolha ao menos uma pessoa.')
      return
    }
    if (selectedTemplates.length === 0) {
      save.setError('Escolha ao menos um tipo de mensagem.')
      return
    }
    if (!liveName.trim()) {
      save.setError('Informe o nome da live.')
      return
    }
    if (needsDate && !liveDate.trim()) {
      save.setError('Informe a data da live.')
      return
    }
    if (needsTime && !liveTime.trim()) {
      save.setError('Informe o horário da live.')
      return
    }
    if (!liveUrl.trim()) {
      save.setError('Informe o link completo da live.')
      return
    }
    if (!scheduleAt.trim()) {
      save.setError('Informe data e hora do envio.')
      return
    }

    const names = selectedTemplates.map((item) => item.label).join('; ')
    const confirmed = await confirmDestructive(
      `Agendar ${selectedTemplates.length} mensagem(ns) (${names}) para ${selected.length} pessoas em ${formatScheduledLocal(scheduleAt)}? Sai pelo mesmo envio das mensagens manuais, para o telefone cadastrado.`,
      { title: 'Agendar WhatsApp', confirmLabel: 'Agendar', cancelLabel: 'Cancelar', danger: false },
    )
    if (!confirmed) return

    const ok = await save.run(async () => {
      await consoleApi.scheduleLive({
        templates: selectedTemplates.map((item) => item.id),
        userIds: selected,
        accessGroups: [
          ...new Set(
            rows
              .filter((user) => selected.includes(user.id) && user.accessGroup)
              .map((user) => user.accessGroup as string),
          ),
        ],
        eventName: liveName.trim(),
        date: needsDate ? liveDate.trim() : undefined,
        time: needsTime ? liveTime.trim() : undefined,
        urlSuffix: liveUrl.trim(),
        scheduledLocal: scheduleAt.trim(),
      })
    })
    if (!ok) return
    showSaveToast(`Agendado para ${formatScheduledLocal(scheduleAt)}.`, 5000)
    jobs.reload()
  }

  async function onCancel(job: LiveBroadcastJob) {
    const confirmed = await confirmDestructive(
      `Cancelar o envio de “${job.eventName}” previsto para ${formatScheduledLocal(job.scheduledLocal)}?`,
      { title: 'Cancelar agendamento', confirmLabel: 'Cancelar envio', cancelLabel: 'Manter', danger: true },
    )
    if (!confirmed) return
    const ok = await save.run(async () => {
      await consoleApi.cancelLiveJob(job.id)
    })
    if (!ok) return
    showSaveToast('Agendamento cancelado.')
    jobs.reload()
  }

  return (
    <>
      <p className={layout.muted}>
        Monte o disparo e escolha quando sai. Na hora, a fila usa o mesmo envio das mensagens manuais: o modelo
        aprovado vai para o telefone cadastrado.
      </p>

      <ErrorText message={users.error || jobs.error || save.error} />
      {(users.loading && !users.data) || (jobs.loading && !jobs.data) ? <Loading /> : null}

      <form className={styles.formWide} onSubmit={(event) => void onSchedule(event)}>
        <RecipientPicker users={rows} selected={selected} onChange={setSelected} withName withType panel />

        <MultiSelectCombo
          label="Tipo de mensagem"
          ariaLabel="Tipo de mensagem"
          emptyLabel="Mensagens"
          options={LIVE_TEMPLATES.map((item) => ({ id: item.id, label: item.label }))}
          selected={templates}
          onToggle={toggleTemplate}
        />

        <Field label="Nome da live" name="liveName" value={liveName} onChange={(event) => setLiveName(event.target.value)} />
        {needsDate ? (
          <Field
            label="Data da live"
            name="liveDate"
            value={liveDate}
            placeholder="05/12/2026"
            onChange={(event) => setLiveDate(event.target.value)}
          />
        ) : null}
        {needsTime ? (
          <Field
            label="Horário da live"
            name="liveTime"
            value={liveTime}
            placeholder="19h"
            onChange={(event) => setLiveTime(event.target.value)}
          />
        ) : null}
        <Field
          label="Link da live"
          name="liveUrl"
          value={liveUrl}
          placeholder="https://conora.com.br/live/…"
          hint="O modelo aprovado abre essa página. Cole o link completo em conora.com.br."
          onChange={(event) => setLiveUrl(event.target.value)}
        />
        <Field
          label="Enviar em"
          name="scheduleAt"
          type="datetime-local"
          value={scheduleAt}
          hint="Data e hora de Brasília em que a fila deve disparar."
          onChange={(event) => setScheduleAt(event.target.value)}
        />
        <div className={layout.formActions}>
          <Button type="submit" disabled={save.busy || selected.length === 0 || selectedTemplates.length === 0}>
            {save.busy ? 'Agendando…' : 'Agendar'}
          </Button>
        </div>
      </form>

      <div className={styles.queue}>
        <h2 className={styles.queueTitle}>Fila</h2>
        {queue.length === 0 ? <p className={layout.muted}>Nenhum agendamento ainda.</p> : null}
        <ul className={styles.queueList}>
          {queue.map((job) => (
            <li key={job.id} className={styles.queueItem}>
              <div className={styles.queueMain}>
                <strong>{job.eventName}</strong>
                <span>
                  {liveJobStatusLabel(job.status)} · {formatScheduledLocal(job.scheduledLocal)}
                </span>
                <span className={styles.queueMeta}>
                  {job.templates.join(', ')} · {job.targeted} pessoas
                  {job.status === 'Sent' || job.status === 'Failed'
                    ? ` · enviadas ${job.sent}, puladas ${job.skipped}, falhas ${job.failed}`
                    : ''}
                </span>
                {job.detail ? <span className={styles.queueMeta}>{job.detail}</span> : null}
              </div>
              {job.status === 'Scheduled' ? (
                <Button type="button" variant="secondary" disabled={save.busy} onClick={() => void onCancel(job)}>
                  Cancelar
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function ManualWhatsAppSection({ seedIds }: { seedIds: string[] }) {
  const users = useLoad(() => consoleApi.listUsers(), [])
  const save = useAction()
  const [selected, setSelected] = useState<string[]>(seedIds)
  const [template, setTemplate] = useState<ConsoleManualWhatsAppTemplate>('livre')
  const [message, setMessage] = useState('')
  const [windowOpen, setWindowOpen] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const rows = users.data ?? []
  const singleId = selected.length === 1 ? selected[0] : null

  useEffect(() => {
    if (seedIds.length > 0) setSelected(seedIds)
  }, [seedIds])

  useEffect(() => {
    if (!singleId) {
      setWindowOpen(false)
      return
    }
    let cancelled = false
    void consoleApi
      .whatsappWindow(singleId)
      .then((result) => {
        if (!cancelled) setWindowOpen(result.open)
      })
      .catch(() => {
        if (!cancelled) setWindowOpen(false)
      })
    return () => {
      cancelled = true
    }
  }, [singleId])

  const isFree = template === 'livre'
  const isWelcome = template === 'boasvindas'

  async function onSend(event: FormEvent) {
    event.preventDefault()
    save.setError(null)
    if (selected.length === 0) {
      save.setError('Escolha ao menos uma pessoa.')
      return
    }
    if (isFree) {
      if (selected.length !== 1) {
        save.setError('A mensagem livre só pode ir para uma pessoa.')
        return
      }
      if (!message.trim()) {
        save.setError('Informe a mensagem.')
        return
      }
    } else if (!isWelcome) {
      save.setError('Escolha a mensagem livre ou Boas-vindas. Os modelos de live ficam no agendamento.')
      return
    }

    const confirmed = await confirmDestructive(
      isFree
        ? `Enviar mensagem livre agora para 1 pessoa? Só funciona se ela escreveu nas últimas 24 horas.`
        : `Enviar o modelo aprovado agora para ${selected.length} pessoa(s)? Vai para o telefone cadastrado, pela Meta. Não precisa de WhatsApp vinculado.`,
      { title: 'Enviar WhatsApp', confirmLabel: 'Enviar', cancelLabel: 'Cancelar', danger: false },
    )
    if (!confirmed) return

    setOutcome(null)
    const report = await save.run(async () => {
      const result = await consoleApi.sendWhatsAppManual({
        template,
        userIds: selected,
        message: isFree ? message.trim() : undefined,
      })
      const next = describeSend(result, 'WhatsApp')
      setOutcome(next)
      if (!next.ok) throw new Error(next.text)
      showSaveToast(next.text, 8000)
      return next
    })
    if (!report) return
  }

  return (
    <>
      <p className={layout.muted}>
        Mensagem livre para uma pessoa, ou o modelo Boas-vindas. Convite, confirmação, lembrete e live começou
        ficam no agendamento. A mensagem livre só sai se essa pessoa escreveu para o Conora nas últimas 24 horas.
      </p>

      <ErrorText message={users.error || save.error} />
      {users.loading && !users.data ? <Loading /> : null}

      <form className={styles.formWide} onSubmit={(event) => void onSend(event)}>
        <RecipientPicker users={rows} selected={selected} onChange={setSelected} withName withType panel />

        <Select
          label="Modelo"
          name="template"
          value={template}
          onChange={(event) => setTemplate(event.target.value as ConsoleManualWhatsAppTemplate)}
        >
          <option value="livre">Mensagem livre</option>
          <option value="boasvindas">Boas-vindas</option>
        </Select>

        {isFree ? (
          <>
            <TextArea
              label="Mensagem"
              name="freeMessage"
              rows={6}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            {singleId && !windowOpen ? (
              <p className={layout.muted}>Esta pessoa não escreveu para o Conora nas últimas 24 horas.</p>
            ) : null}
          </>
        ) : null}

        <div className={layout.formActions}>
          <Button type="submit" disabled={save.busy || selected.length === 0}>
            {save.busy ? 'Enviando…' : 'Enviar agora'}
          </Button>
          <div className={styles.sendResult}>
            {outcome?.ok ? (
              <p className={layout.muted} role="status">
                {outcome.text}
              </p>
            ) : (
              <ErrorText message={outcome?.text ?? save.error} />
            )}
          </div>
        </div>
      </form>
    </>
  )
}

function PushSection({ seedIds }: { seedIds: string[] }) {
  const users = useLoad(() => consoleApi.listUsers(), [])
  const save = useAction()
  const [selected, setSelected] = useState<string[]>(seedIds)
  const [message, setMessage] = useState('')
  const rows = users.data ?? []

  useEffect(() => {
    if (seedIds.length > 0) setSelected(seedIds)
  }, [seedIds])

  async function onSend(event: FormEvent) {
    event.preventDefault()
    save.setError(null)
    if (selected.length === 0) {
      save.setError('Escolha ao menos uma pessoa.')
      return
    }
    if (!message.trim()) {
      save.setError('Informe a mensagem.')
      return
    }

    const confirmed = await confirmDestructive(
      `Enviar notificação push para ${selected.length} pessoa(s)? Quem não tem o app com permissão fica de fora.`,
      { title: 'Enviar push', confirmLabel: 'Enviar', cancelLabel: 'Cancelar', danger: false },
    )
    if (!confirmed) return

    const ok = await save.run(async () => {
      const result = await consoleApi.sendPush({
        userIds: selected,
        body: message.trim(),
        title: 'Conora',
      })
      resultToast(result, 'Push')
    })
    if (!ok) return
  }

  return (
    <section className={styles.section} aria-label="Notificação push">
      <p className={layout.muted}>
        Envio imediato. O título é Conora e o corpo é a mensagem. Só chega em aparelhos com o app e a permissão
        ligada.
      </p>

      <ErrorText message={users.error || save.error} />
      {users.loading && !users.data ? <Loading /> : null}

      <form className={styles.formWide} onSubmit={(event) => void onSend(event)}>
        <RecipientPicker users={rows} selected={selected} onChange={setSelected} withName withType panel />
        <TextArea
          label="Mensagem"
          name="pushMessage"
          rows={5}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
        <div className={layout.formActions}>
          <Button type="submit" disabled={save.busy || selected.length === 0 || !message.trim()}>
            {save.busy ? 'Enviando…' : 'Enviar'}
          </Button>
        </div>
      </form>
    </section>
  )
}
