import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  consoleApi,
  type ConsoleEmailKind,
  type ConsoleUserAccess,
  type LiveBroadcastJob,
  type LiveBroadcastTemplate,
} from '../api/finance'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { MultiSelectCombo } from '../components/ui/MultiSelectCombo'
import { Select } from '../components/ui/Select'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { confirmDestructive } from '../lib/confirm'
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

type Channel = 'email' | 'whatsapp'

/** Console: e-mail previews and scheduled WhatsApp live broadcasts. */
export function ConsoleComunicacaoPage() {
  const [channel, setChannel] = useState<Channel>('email')

  return (
    <div className={`${layout.page} ${styles.page}`}>
      <header className={layout.header}>
        <div>
          <h1>Comunicação</h1>
          <p className={layout.muted}>
            E-mails do produto e WhatsApp das lives. O WhatsApp entra na fila e só sai na data e hora agendadas.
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
      </div>

      {channel === 'email' ? <EmailSection /> : <WhatsAppSection />}
    </div>
  )
}

function EmailSection() {
  const list = useLoad(() => consoleApi.emails(), [])
  const emails = list.data ?? []
  const [key, setKey] = useState('')
  const [subject, setSubject] = useState('')
  const [html, setHtml] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!key && emails.length > 0) setKey(emails[0].key)
  }, [emails, key])

  async function preview() {
    if (!key) return
    setBusy(true)
    setError(null)
    try {
      const result = await consoleApi.emailPreview(key)
      setSubject(result.subject)
      setHtml(result.html)
    } catch {
      setError('Não foi possível abrir a prévia.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.section} aria-label="E-mail">
      <p className={layout.muted}>
        Quem entra recebe um e-mail por dia. Quem já está no Conora recebe os seis de uso, um atrás do outro.
      </p>

      <ErrorText message={list.error} />
      {list.loading && !list.data ? <Loading /> : null}

      {emails.length > 0 ? (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault()
            void preview()
          }}
        >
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
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={!key || busy}>
            {busy ? 'Abrindo…' : 'Ver prévia'}
          </Button>
        </form>
      ) : null}

      <ErrorText message={error} />

      {html ? (
        <div className={styles.preview}>
          <p className={styles.subject}>{subject}</p>
          <iframe className={styles.frame} title="Prévia do e-mail" sandbox="" srcDoc={html} />
        </div>
      ) : null}
    </section>
  )
}

function WhatsAppSection() {
  const users = useLoad(() => consoleApi.listUsers(), [])
  const jobs = useLoad(() => consoleApi.listLiveJobs(), [])
  const save = useAction()
  const [groups, setGroups] = useState<BroadcastAccessGroup[]>(['subscribed', 'granted', 'trial'])
  const [templates, setTemplates] = useState<LiveBroadcastTemplate[]>(['convite'])
  const [liveName, setLiveName] = useState('')
  const [liveDate, setLiveDate] = useState('')
  const [liveTime, setLiveTime] = useState('')
  const [liveUrl, setLiveUrl] = useState('')
  const [scheduleAt, setScheduleAt] = useState(defaultScheduleLocal)

  const rows = users.data ?? []
  const queue = jobs.data ?? []
  const audience = useMemo(() => {
    if (groups.length === 0) return [] as ConsoleUserAccess[]
    return rows.filter((user) => {
      const group = user.accessGroup
      return group != null && groups.includes(group)
    })
  }, [rows, groups])

  const selectedTemplates = useMemo(
    () => LIVE_TEMPLATES.filter((item) => templates.includes(item.id)),
    [templates],
  )
  const needsDate = selectedTemplates.some((item) => item.needsDate)
  const needsTime = selectedTemplates.some((item) => item.needsTime)

  function toggleGroup(id: BroadcastAccessGroup) {
    setGroups((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  function toggleTemplate(id: LiveBroadcastTemplate) {
    setTemplates((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  async function onSchedule(event: FormEvent) {
    event.preventDefault()
    save.setError(null)
    if (audience.length === 0) {
      save.setError('Escolha ao menos um tipo de usuário com pessoas na lista.')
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
      `Agendar ${selectedTemplates.length} mensagem(ns) (${names}) para ${audience.length} pessoas em ${formatScheduledLocal(scheduleAt)}? Só recebe quem autorizou o WhatsApp e tem número vinculado.`,
      { title: 'Agendar WhatsApp', confirmLabel: 'Agendar', cancelLabel: 'Cancelar', danger: false },
    )
    if (!confirmed) return

    const ok = await save.run(async () => {
      await consoleApi.scheduleLive({
        templates: selectedTemplates.map((item) => item.id),
        userIds: audience.map((user) => user.id),
        accessGroups: groups,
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
    <section className={styles.section} aria-label="WhatsApp">
      <p className={layout.muted}>
        Monte o disparo, escolha quando sai, e a mensagem fica na fila. O worker envia na hora certa. Modelo Meta
        aprovado; só quem autorizou e vinculou o número.
      </p>

      <ErrorText message={users.error || jobs.error || save.error} />
      {(users.loading && !users.data) || (jobs.loading && !jobs.data) ? <Loading /> : null}

      <form className={styles.formWide} onSubmit={(event) => void onSchedule(event)}>
        <MultiSelectCombo
          label="Quem recebe"
          ariaLabel="Quem recebe"
          emptyLabel="Tipos de usuário"
          options={BROADCAST_ACCESS_GROUPS}
          selected={groups}
          onToggle={toggleGroup}
        />
        <p className={styles.audienceCount}>{audience.length} pessoas no filtro</p>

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
          placeholder="https://youtu.be/…"
          hint="Cole o link completo. Envia como está, sem prefixo."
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
          <Button type="submit" disabled={save.busy || audience.length === 0 || selectedTemplates.length === 0}>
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
    </section>
  )
}
