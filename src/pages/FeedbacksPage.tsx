import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import {
  feedbackApi,
  type FeedbackItem,
  type FeedbackMessage,
  type FeedbackStatus,
} from '../api/finance'
import { PageHeader } from '../components/PageHeader'
import { Button } from '../components/ui/Button'
import { Empty, ErrorText, Loading } from '../components/ui/Feedback'
import { TextArea } from '../components/ui/TextArea'
import { useAction } from '../hooks/useAction'
import { useLoad } from '../hooks/useLoad'
import { FEEDBACK_CLOSED_NOTE_LABELS, FEEDBACK_SATISFACTION_LABELS, feedbackRatingColor } from '../lib/feedbackRatingColors'
import { formatDateTime } from '../lib/format'
import styles from './FeedbacksPage.module.css'

function commentPreview(text: string) {
  const value = text.trim()
  if (value.length <= 50) return value
  return `${value.slice(0, 50)}…`
}

function statusLabel(status: FeedbackStatus | undefined) {
  if (status === 'Lido') return 'Em análise'
  if (status === 'Respondido') return 'Respondido'
  return 'Pendente'
}

function statusClass(status: FeedbackStatus | undefined) {
  if (status === 'Lido') return styles.statusLido
  if (status === 'Respondido') return styles.statusRespondido
  return styles.statusNovo
}

function threadTurns(item: FeedbackItem) {
  const messages = item.mensagens ?? []
  const firstIsOriginal = messages[0]?.autor === 'Usuario'
  const original = firstIsOriginal ? messages[0] : undefined
  const rest = messages.filter((_, index) => !(index === 0 && firstIsOriginal))
  return [
    {
      key: 'original',
      kind: 'user' as const,
      author: 'Você',
      replyName: 'Você',
      createdAt: item.createdAt,
      text: item.comentario,
      lidoPorNome: original?.lidoPorUsuarioNome ?? null,
      lidaEm: original?.lidaEm ?? null,
      message: null as FeedbackMessage | null,
    },
    ...rest.map((message) => ({
      key: message.id,
      kind: message.autor === 'Usuario' ? ('user' as const) : ('support' as const),
      author: message.autor === 'Usuario' ? 'Você' : 'Suporte',
      replyName: message.autor === 'Usuario' ? 'Você' : 'Suporte',
      createdAt: message.createdAt,
      text: message.texto,
      lidoPorNome: message.lidoPorUsuarioNome ?? null,
      lidaEm: message.lidaEm ?? null,
      message,
    })),
  ]
}

export function FeedbacksPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const abertoParam = params.get('aberto')
  const list = useLoad(() => feedbackApi.listMine(), [])
  const [aberto, setAberto] = useState<string | null>(abertoParam)
  const items = list.data ?? []
  const skipSearchReload = useRef(true)
  const markedRead = useRef(new Set<string>())

  useEffect(() => {
    if (skipSearchReload.current) {
      skipSearchReload.current = false
      return
    }
    list.reload()
  }, [location.search, list.reload])

  useEffect(() => {
    if (!items.length) return
    if (abertoParam && items.some((item) => item.id === abertoParam)) {
      setAberto(abertoParam)
      return
    }
    setAberto((current) => {
      if (current && items.some((item) => item.id === current)) return current
      return items.find((item) => item.status === 'Respondido')?.id ?? current
    })
  }, [items, abertoParam])

  useEffect(() => {
    if (!aberto) return
    const item = items.find((entry) => entry.id === aberto)
    const hasSupport = (item?.mensagens ?? []).some((message) => message.autor === 'Suporte')
    if (!item || (!item.resposta && !hasSupport)) return
    if (!item.respostaLidaEm) markedRead.current.delete(item.id)
    if (markedRead.current.has(item.id)) return
    markedRead.current.add(item.id)
    void feedbackApi.markReplyRead(item.id).catch(() => {
      markedRead.current.delete(item.id)
    })
  }, [aberto, items])

  return (
    <div>
      <div className={styles.top}>
        <PageHeader title="Seus feedbacks" />
        <Button type="button" onClick={() => window.dispatchEvent(new Event('conora:open-feedback'))}>
          Novo
        </Button>
      </div>
      <ErrorText message={list.error} />
      {list.loading && !list.data ? <Loading /> : null}
      {!list.loading && items.length === 0 ? (
        <Empty>Nenhum feedback ainda. Use o lápis no topo para enviar.</Empty>
      ) : null}
      <div className={styles.list}>
        {items.map((item) => (
          <FeedbackCard
            key={item.id}
            item={item}
            open={aberto === item.id}
            onToggle={() => setAberto((current) => (current === item.id ? null : item.id))}
            onChanged={() => list.reload()}
          />
        ))}
      </div>
    </div>
  )
}

function FeedbackCard({
  item,
  open,
  onToggle,
  onChanged,
}: {
  item: FeedbackItem
  open: boolean
  onToggle: () => void
  onChanged: () => void
}) {
  const reply = useAction()
  const rate = useAction()
  const [texto, setTexto] = useState('')
  const turns = threadTurns(item)

  async function send(event: FormEvent) {
    event.preventDefault()
    const value = texto.trim()
    if (!value) return
    if (await reply.run(() => feedbackApi.postMessage(item.id, value))) {
      setTexto('')
      onChanged()
    }
  }

  async function choose(messageId: string, nota: number) {
    if (await rate.run(() => feedbackApi.rateMessage(item.id, messageId, nota))) onChanged()
  }

  return (
    <article className={styles.item}>
      <button
        type="button"
        className={styles.summary}
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className={styles.summaryTop}>
          <span className={styles.title}>{item.modulo}</span>
          {item.nota >= 1 ? (
            <span
              className={styles.preview}
              style={{ color: feedbackRatingColor(item.nota) }}
              aria-label={FEEDBACK_CLOSED_NOTE_LABELS[item.nota]}
            >
              {'★'.repeat(item.nota)}
              {'☆'.repeat(5 - item.nota)} {FEEDBACK_CLOSED_NOTE_LABELS[item.nota]}
            </span>
          ) : null}
          <span className={styles.preview}>{formatDateTime(item.createdAt)}</span>
          <span className={statusClass(item.status)}>{statusLabel(item.status)}</span>
        </span>
        <span className={styles.preview}>{commentPreview(item.comentario)}</span>
      </button>
      {open ? (
        <div className={styles.thread}>
          {turns.map((turn, index) => {
            const reply = turns.slice(index + 1).find((entry) => entry.kind !== turn.kind)
            const read = turn.lidoPorNome && turn.lidaEm
            const message = turn.message
            return (
              <article
                key={turn.key}
                className={turn.kind === 'user' ? styles.turnUser : styles.turnSupport}
              >
                <div className={styles.turnHead}>
                  <strong>{turn.author}</strong>
                  <time dateTime={turn.createdAt}>{formatDateTime(turn.createdAt)}</time>
                </div>
                <p className={styles.turnText}>{turn.text}</p>
                {read || reply ? (
                  <div className={styles.seals}>
                    {read ? (
                      <span className={styles.seal}>
                        Lido por {turn.lidoPorNome} · {formatDateTime(turn.lidaEm)}
                      </span>
                    ) : null}
                    {reply ? (
                      <span className={styles.seal}>
                        Respondido por {reply.replyName} · {formatDateTime(reply.createdAt)}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {message?.autor === 'Suporte' ? (
                  <div>
                    <p className={styles.meta}>Qual o seu nível de satisfação com essa resposta?</p>
                    <div className={styles.stars} role="group" aria-label="Satisfação de 1 a 5">
                      {[1, 2, 3, 4, 5].map((nota) => {
                        const filled = (message.notaSatisfacao ?? 0) >= nota
                        return (
                          <button
                            key={nota}
                            type="button"
                            className={styles.star}
                            aria-label={FEEDBACK_SATISFACTION_LABELS[nota]}
                            aria-pressed={message.notaSatisfacao === nota}
                            disabled={rate.busy}
                            onClick={() => void choose(message.id, nota)}
                            style={{ color: filled ? feedbackRatingColor(nota) : undefined }}
                          >
                            {filled ? '★' : '☆'}
                          </button>
                        )
                      })}
                    </div>
                    {message.notaSatisfacao ? (
                      <p className={styles.saved}>
                        Nota {message.notaSatisfacao} registrada · {FEEDBACK_SATISFACTION_LABELS[message.notaSatisfacao]}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </article>
            )
          })}
          <form className={styles.composer} onSubmit={(event) => void send(event)}>
            <TextArea
              label="Nova resposta"
              name={`resposta-${item.id}`}
              value={texto}
              onChange={(event) => setTexto(event.target.value)}
              rows={3}
              maxLength={2000}
            />
            <ErrorText message={reply.error || rate.error} />
            <div className={styles.actions}>
              <Button type="submit" disabled={reply.busy || !texto.trim()}>
                {reply.busy ? 'Enviando…' : 'Enviar'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </article>
  )
}
