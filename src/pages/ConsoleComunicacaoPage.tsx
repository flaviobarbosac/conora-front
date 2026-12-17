import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  consoleApi,
  type ConsoleEmailKind,
  type ConsoleSendResult,
  type ConsoleUserAccess,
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
  SENDABLE_EMAIL_KEYS,
  type ComunicacaoChannel,
} from '../lib/consoleComunicacao'
import {
  BROADCAST_ACCESS_GROUPS,
  type BroadcastAccessGroup,
} from '../lib/liveBroadcast'
import {
  defaultLiveForm,
  livePublicAbsoluteUrl,
  liveSessionStatusLabel,
  padLiveFaqSlots,
  padLiveTestimonialSlots,
  slugFromLiveTitle,
} from '../lib/liveSession'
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

/** Console: e-mail, push and live session to chosen people. */
export function ConsoleComunicacaoPage() {
  const [params] = useSearchParams()
  const [channel, setChannel] = useState<ComunicacaoChannel>(() => {
    const next = parseComunicacaoChannel(params.get('canal'))
    return next === 'whatsapp' ? 'email' : next
  })
  const seedIds = useMemo(() => parseComunicacaoUserIds(params.get('usuarios')), [params])

  useEffect(() => {
    const next = parseComunicacaoChannel(params.get('canal'))
    setChannel(next === 'whatsapp' ? 'email' : next)
  }, [params])

  return (
    <div className={`${layout.page} ${styles.page}`}>
      <header className={layout.header}>
        <div>
          <h1>Comunicação</h1>
          <p className={layout.muted}>
            E-mail e notificação push para as pessoas que você escolher. O push sai na hora.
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
          aria-selected={channel === 'push'}
          className={channel === 'push' ? styles.tabActive : styles.tab}
          onClick={() => setChannel('push')}
        >
          Notificação push
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channel === 'live'}
          className={channel === 'live' ? styles.tabActive : styles.tab}
          onClick={() => setChannel('live')}
        >
          Live
        </button>
      </div>

      {channel === 'email' ? <EmailSection seedIds={seedIds} /> : null}
      {channel === 'push' ? <PushSection seedIds={seedIds} /> : null}
      {channel === 'live' ? <LiveSessionSection /> : null}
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

function LiveSessionSection() {
  const list = useLoad(() => consoleApi.listLives(), [])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const detail = useLoad(
    () => (selectedId ? consoleApi.getLive(selectedId) : Promise.resolve(null)),
    [selectedId],
  )
  const save = useAction()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState(defaultLiveForm())

  useEffect(() => {
    const data = detail.data
    if (!data) return
    setForm({
      code: data.code,
      theme: data.theme,
      headline: data.headline ?? '',
      subheadline: data.subheadline ?? '',
      urgency: data.urgency ?? '',
      guarantee: data.guarantee ?? '',
      eventDate: toDateInput(data.eventDate),
      eventTime: toTimeInput(data.eventTime),
      script: data.script,
      promoPath: data.promoPath,
      externalUrl: data.externalUrl,
      youtubeUrl: data.youtubeUrl,
      faq: padLiveFaqSlots(data.faq),
      testimonials: padLiveTestimonialSlots(data.testimonials),
    })
    setEditing(false)
  }, [detail.data])

  function startCreate() {
    setSelectedId(null)
    setForm(defaultLiveForm())
    setEditing(true)
  }

  async function onSave(event: FormEvent) {
    event.preventDefault()
    const body = {
      code: form.code.trim() || undefined,
      theme: form.theme.trim(),
      headline: form.headline.trim() || undefined,
      subheadline: form.subheadline.trim() || undefined,
      urgency: form.urgency.trim() || undefined,
      guarantee: form.guarantee.trim() || undefined,
      eventDate: form.eventDate.trim(),
      eventTime: form.eventTime.trim(),
      script: form.script,
      promoPath: form.promoPath.trim() || undefined,
      externalUrl: form.externalUrl.trim(),
      youtubeUrl: form.youtubeUrl.trim(),
      faq: form.faq
        .map((item) => ({
          question: item.question.trim(),
          answer: item.answer.trim(),
        }))
        .filter((item) => item.question || item.answer),
      testimonials: form.testimonials
        .map((item) => ({
          name: item.name.trim(),
          text: item.text.trim(),
          photoUrl: item.photoUrl.trim() || undefined,
        }))
        .filter((item) => item.name || item.text || item.photoUrl),
    }
    let savedId: string | null = null
    const ok = await save.run(async () => {
      const saved = selectedId
        ? await consoleApi.updateLive(selectedId, body)
        : await consoleApi.createLive(body)
      savedId = saved.id
    })
    if (!ok || !savedId) return
    showSaveToast(selectedId ? 'Live atualizada.' : 'Live criada.')
    setSelectedId(savedId)
    setEditing(false)
    list.reload()
    detail.reload()
  }

  async function onCancelLive() {
    if (!selectedId) return
    if (!(await confirmDestructive('Cancelar esta live? Ela fica cancelada, sem apagar.'))) return
    const ok = await save.run(() => consoleApi.cancelLive(selectedId))
    if (!ok) return
    showSaveToast('Live cancelada.')
    list.reload()
    detail.reload()
  }

  async function onDeleteLive() {
    if (!selectedId) return
    if (!(await confirmDestructive('Excluir esta live do sistema?'))) return
    const ok = await save.run(() => consoleApi.deleteLive(selectedId))
    if (!ok) return
    showSaveToast('Live excluída.')
    setSelectedId(null)
    setEditing(false)
    setForm(defaultLiveForm())
    list.reload()
  }

  async function onRemoveLead(leadId: string) {
    if (!selectedId) return
    if (!(await confirmDestructive('Remover esta pessoa da live?'))) return
    const ok = await save.run(() => consoleApi.removeLiveLead(selectedId, leadId))
    if (!ok) return
    showSaveToast('Pessoa removida.')
    detail.reload()
    list.reload()
  }

  const rows = list.data ?? []
  const current = detail.data
  const index = current?.index
  const showForm = editing || !selectedId
  const previewSlug =
    slugFromLiveTitle(form.theme) || (current?.code ?? form.code).trim() || ''

  function openPublicPage(slug = previewSlug) {
    const url = livePublicAbsoluteUrl(slug)
    if (!url) return
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <section className={styles.section} aria-label="Live">
      <p className={layout.muted}>
        Cadastro da sessão: título, links, data, horário e roteiro. A URL da página sai do título
        (ex.: Bola de Neve → /live/bola-de-neve). Nada é enviado por aqui.
      </p>

      <ErrorText message={list.error || detail.error || save.error} />
      {list.loading && !list.data ? <Loading /> : null}

      <div className={styles.liveLayout}>
        <div className={styles.liveList}>
          <div className={styles.liveListHeader}>
            <h2>Lives</h2>
            <Button type="button" onClick={startCreate}>
              Nova live
            </Button>
          </div>
          {rows.length === 0 ? <p className={styles.audienceEmpty}>Nenhuma live ainda.</p> : null}
          <ul className={styles.liveItems}>
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className={selectedId === row.id ? styles.liveItemActive : styles.liveItem}
                  onClick={() => {
                    setSelectedId(row.id)
                    setEditing(false)
                  }}
                >
                  <strong>{row.theme}</strong>
                  <span>
                    {liveSessionStatusLabel(row.status)} · {row.eventDate} {row.eventTime}
                  </span>
                  <span>
                    {row.index.confirmed} inscritos · {row.index.clicks} cliques
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.liveDetail}>
          {selectedId && !editing && current ? (
            <>
              <div className={styles.liveActions}>
                <Button type="button" onClick={() => setEditing(true)}>
                  Editar
                </Button>
                {current.code ? (
                  <Button type="button" onClick={() => openPublicPage(current.code)}>
                    Visualizar página
                  </Button>
                ) : null}
                {current.status !== 'Cancelled' ? (
                  <Button type="button" onClick={() => void onCancelLive()}>
                    Cancelar
                  </Button>
                ) : null}
                <Button type="button" onClick={() => void onDeleteLive()}>
                  Excluir
                </Button>
              </div>

              {index ? (
                <dl className={styles.liveIndex}>
                  <div>
                    <dt>Cliques</dt>
                    <dd>{index.clicks}</dd>
                  </div>
                  <div>
                    <dt>Inscritos</dt>
                    <dd>{index.confirmed}</dd>
                  </div>
                  <div>
                    <dt>Usuários Conora</dt>
                    <dd>{index.conoraUsers}</dd>
                  </div>
                  <div>
                    <dt>Não-usuários</dt>
                    <dd>{index.nonUsers}</dd>
                  </div>
                  <div>
                    <dt>Conversão clique→inscrição</dt>
                    <dd>{index.clickToConfirmPercent}%</dd>
                  </div>
                  <div>
                    <dt>WhatsApp</dt>
                    <dd>
                      {index.whatsAppPending} pend. · {index.whatsAppSent} env. · {index.whatsAppFailed} falhou
                    </dd>
                  </div>
                </dl>
              ) : null}

              <p className={layout.muted}>
                Página: <a href={livePublicAbsoluteUrl(current.code)}>{livePublicAbsoluteUrl(current.code)}</a>
              </p>

              <LeadList title="Cliques" rows={current.clicks} onRemove={onRemoveLead} />
              <LeadList title="Inscritos" rows={current.confirmed} onRemove={onRemoveLead} />
            </>
          ) : null}

          {showForm ? (
            <form className={styles.formWide} onSubmit={(event) => void onSave(event)}>
              <h2>{selectedId ? 'Editar live' : 'Nova live'}</h2>
              <Field
                label="Título"
                name="theme"
                value={form.theme}
                onChange={(e) => {
                  const theme = e.target.value
                  const slug = slugFromLiveTitle(theme)
                  setForm((f) => ({
                    ...f,
                    theme,
                    code: slug,
                    promoPath: slug ? `live/${slug}` : f.promoPath,
                  }))
                }}
                required
              />
              <details className={styles.formAccordion}>
                <summary className={styles.formAccordionSummary}>Headlines e descrições</summary>
                <div className={styles.formAccordionBody}>
                  <Field
                    label="Headline (título de venda)"
                    name="headline"
                    value={form.headline}
                    placeholder="Opcional — aparece na página no lugar do título"
                    onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))}
                  />
                  <Field
                    label="Subheadline"
                    name="subheadline"
                    value={form.subheadline}
                    placeholder="Opcional — frase de apoio abaixo do headline"
                    onChange={(e) => setForm((f) => ({ ...f, subheadline: e.target.value }))}
                  />
                  <Field
                    label="Urgência"
                    name="urgency"
                    value={form.urgency}
                    placeholder="Opcional — ex.: últimas 10 vagas"
                    onChange={(e) => setForm((f) => ({ ...f, urgency: e.target.value }))}
                  />
                  <Field
                    label="Garantia"
                    name="guarantee"
                    value={form.guarantee}
                    placeholder="Opcional — selo de tranquilização na página"
                    onChange={(e) => setForm((f) => ({ ...f, guarantee: e.target.value }))}
                  />
                  <div className={styles.whenRow}>
                    <Field
                      label="Data"
                      name="eventDate"
                      type="date"
                      value={form.eventDate}
                      onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
                      required
                    />
                    <Field
                      label="Horário"
                      name="eventTime"
                      type="time"
                      value={form.eventTime}
                      onChange={(e) => setForm((f) => ({ ...f, eventTime: e.target.value }))}
                      required
                    />
                  </div>
                  {previewSlug ? (
                    <p className={layout.muted}>
                      Endereço: /live/{previewSlug}{' '}
                      <button type="button" className={styles.linkButton} onClick={() => openPublicPage(previewSlug)}>
                        Visualizar página
                      </button>
                    </p>
                  ) : null}
                </div>
              </details>
              <details className={styles.formAccordion}>
                <summary className={styles.formAccordionSummary}>Links e roteiro</summary>
                <div className={styles.formAccordionBody}>
                  <Field
                    label="Link da propaganda (caminho)"
                    name="promoPath"
                    value={form.promoPath}
                    placeholder="live/quinta"
                    hint="Sem https://conora.com.br/. Vazio usa live/{código}."
                    onChange={(e) => setForm((f) => ({ ...f, promoPath: e.target.value }))}
                  />
                  <Field
                    label="Link externo da live"
                    name="externalUrl"
                    value={form.externalUrl}
                    placeholder="https://www.youtube.com/live/…"
                    onChange={(e) => setForm((f) => ({ ...f, externalUrl: e.target.value }))}
                  />
                  <Field
                    label="YouTube na página"
                    name="youtubeUrl"
                    value={form.youtubeUrl}
                    placeholder="https://www.youtube.com/watch?v=… ou /live/…"
                    onChange={(e) => setForm((f) => ({ ...f, youtubeUrl: e.target.value }))}
                  />
                  <TextArea
                    label="Roteiro"
                    name="script"
                    value={form.script}
                    rows={6}
                    onChange={(e) => setForm((f) => ({ ...f, script: e.target.value }))}
                  />
                </div>
              </details>
              <details className={styles.formAccordion}>
                <summary className={styles.formAccordionSummary}>Perguntas frequentes</summary>
                <div className={styles.formAccordionBody}>
                  {form.faq.map((item, index) => (
                    <div key={`faq-${index}`} className={styles.faqItem}>
                      <Field
                        label={`Pergunta ${index + 1}`}
                        name={`faqQuestion${index + 1}`}
                        value={item.question}
                        onChange={(e) => {
                          const question = e.target.value
                          setForm((f) => {
                            const faq = f.faq.map((row, i) => (i === index ? { ...row, question } : row))
                            return { ...f, faq }
                          })
                        }}
                      />
                      <TextArea
                        label={`Resposta ${index + 1}`}
                        name={`faqAnswer${index + 1}`}
                        value={item.answer}
                        rows={3}
                        onChange={(e) => {
                          const answer = e.target.value
                          setForm((f) => {
                            const faq = f.faq.map((row, i) => (i === index ? { ...row, answer } : row))
                            return { ...f, faq }
                          })
                        }}
                      />
                    </div>
                  ))}
                </div>
              </details>
              <details className={styles.formAccordion}>
                <summary className={styles.formAccordionSummary}>Depoimentos</summary>
                <div className={styles.formAccordionBody}>
                  {form.testimonials.map((item, index) => (
                    <div key={`testimonial-${index}`} className={styles.faqItem}>
                      <Field
                        label={`Nome ${index + 1}`}
                        name={`testimonialName${index + 1}`}
                        value={item.name}
                        onChange={(e) => {
                          const name = e.target.value
                          setForm((f) => {
                            const testimonials = f.testimonials.map((row, i) =>
                              i === index ? { ...row, name } : row,
                            )
                            return { ...f, testimonials }
                          })
                        }}
                      />
                      <TextArea
                        label={`Texto ${index + 1}`}
                        name={`testimonialText${index + 1}`}
                        value={item.text}
                        rows={3}
                        onChange={(e) => {
                          const text = e.target.value
                          setForm((f) => {
                            const testimonials = f.testimonials.map((row, i) =>
                              i === index ? { ...row, text } : row,
                            )
                            return { ...f, testimonials }
                          })
                        }}
                      />
                      <Field
                        label={`Foto URL ${index + 1}`}
                        name={`testimonialPhoto${index + 1}`}
                        value={item.photoUrl}
                        placeholder="Opcional — https://…"
                        onChange={(e) => {
                          const photoUrl = e.target.value
                          setForm((f) => {
                            const testimonials = f.testimonials.map((row, i) =>
                              i === index ? { ...row, photoUrl } : row,
                            )
                            return { ...f, testimonials }
                          })
                        }}
                      />
                    </div>
                  ))}
                </div>
              </details>
              <div className={styles.liveActions}>
                <Button type="submit" disabled={save.busy}>
                  {save.busy ? 'Salvando…' : 'Salvar'}
                </Button>
                {selectedId ? (
                  <Button
                    type="button"
                    onClick={() => {
                      setEditing(false)
                      if (detail.data) {
                        setForm({
                          code: detail.data.code,
                          theme: detail.data.theme,
                          headline: detail.data.headline ?? '',
                          subheadline: detail.data.subheadline ?? '',
                          urgency: detail.data.urgency ?? '',
                          guarantee: detail.data.guarantee ?? '',
                          eventDate: toDateInput(detail.data.eventDate),
                          eventTime: toTimeInput(detail.data.eventTime),
                          script: detail.data.script,
                          promoPath: detail.data.promoPath,
                          externalUrl: detail.data.externalUrl,
                          youtubeUrl: detail.data.youtubeUrl,
                          faq: padLiveFaqSlots(detail.data.faq),
                          testimonials: padLiveTestimonialSlots(detail.data.testimonials),
                        })
                      }
                    }}
                  >
                    Descartar
                  </Button>
                ) : null}
              </div>
            </form>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function LeadList({
  title,
  rows,
  onRemove,
}: {
  title: string
  rows: { id: string; maskedName: string; email: string; isConoraUser: boolean }[]
  onRemove: (id: string) => void
}) {
  return (
    <section className={styles.leadBlock}>
      <h3>
        {title} ({rows.length})
      </h3>
      {rows.length === 0 ? <p className={styles.audienceEmpty}>Ninguém ainda.</p> : null}
      <ul className={styles.leadList}>
        {rows.map((row) => (
          <li key={row.id} className={styles.leadRow}>
            <span>
              {row.maskedName || row.email}
              {row.isConoraUser ? ' · Conora' : ''}
            </span>
            <Button type="button" onClick={() => void onRemove(row.id)}>
              Remover
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function toDateInput(value: string): string {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim())
  if (iso) return value.trim()
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim())
  if (br) return `${br[3]}-${br[2]}-${br[1]}`
  return value
}

function toTimeInput(value: string): string {
  const match = /^(\d{1,2})h(\d{2})?$/.exec(value.trim())
  if (match) return `${String(Number(match[1])).padStart(2, '0')}:${match[2] ?? '00'}`
  if (/^\d{2}:\d{2}$/.test(value.trim())) return value.trim()
  return value
}
