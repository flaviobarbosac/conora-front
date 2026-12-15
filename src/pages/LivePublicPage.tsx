import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { consoleApi, type LivePublicPage as LivePublicData } from '../api/finance'
import { BrandLockup } from '../components/BrandLockup'
import { YoutubeEmbed } from '../components/YoutubeEmbed'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useAction } from '../hooks/useAction'
import { errorMessage } from '../lib/format'
import { formatLiveSubheadlineLine, livePublicWhenLine, splitLiveHeadlineLines } from '../lib/liveSession'
import { youtubeVideoId } from '../lib/youtubeEmbed'
import { showSaveToast } from '../lib/saveToast'
import styles from './LivePublicPage.module.css'

export function LivePublicPage() {
  const { slug = '' } = useParams()
  const [params] = useSearchParams()
  const source = useMemo(() => {
    const raw = (params.get('origem') || params.get('source') || '').toLowerCase()
    return raw === 'push' || raw === 'email' || raw === 'whatsapp' ? raw : 'direct'
  }, [params])

  const [page, setPage] = useState<LivePublicData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [externalUrl, setExternalUrl] = useState<string | null>(null)
  const save = useAction()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(null)
    void consoleApi
      .getPublicLive(slug)
      .then((data) => {
        if (cancelled) return
        setPage(data)
        if (data.isConoraUser) {
          setName(data.knownName ?? '')
          setEmail(data.knownEmail ?? '')
          setPhone(data.knownPhone ?? '')
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(errorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  useEffect(() => {
    // Clicks need a name: only identified Conora users (name from account). Anonymous page views are not stored.
    if (!slug || loading || loadError || !page?.isConoraUser) return
    void consoleApi.recordLiveClick(slug, source).catch(() => undefined)
  }, [slug, loading, loadError, source, page?.isConoraUser])

  async function onConfirm(event: FormEvent) {
    event.preventDefault()
    await save.run(async () => {
      const result = await consoleApi.confirmLive(slug, {
        name: name.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        source,
      })
      setConfirmed(true)
      setExternalUrl(result.externalUrl)
      showSaveToast('Vaga garantida.')
    })
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.stateBanner}>
          <Loading />
        </div>
      </main>
    )
  }

  if (loadError || !page) {
    return (
      <main className={styles.page}>
        <header className={styles.header}>
          <div className={styles.brandMark}>
            <BrandLockup size="auth" showOnra />
          </div>
          <div className={styles.headerCenter}>
            <h1 className={styles.headline}>Conora Live</h1>
          </div>
        </header>
        <div className={styles.body}>
          <ErrorText message={loadError || 'Live não encontrada.'} />
        </div>
      </main>
    )
  }

  const youtubeId = youtubeVideoId((page.youtubeUrl ?? '').trim())
  const hasYoutube = /^[\w-]{11}$/.test(youtubeId)
  const displayTitle = (page.headline ?? '').trim() || page.theme
  const headlineLines = splitLiveHeadlineLines(displayTitle)
  const subheadline = formatLiveSubheadlineLine(page.subheadline ?? '')
  const urgency = (page.urgency ?? '').trim()
  const guarantee = (page.guarantee ?? '').trim()
  const faqItems = (page.faq ?? []).filter(
    (item) => (item.question ?? '').trim() || (item.answer ?? '').trim(),
  )
  const testimonials = (page.testimonials ?? []).filter(
    (item) => (item.name ?? '').trim() || (item.text ?? '').trim(),
  )

  function scrollToSignup() {
    document.getElementById('garantir-vaga')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brandMark}>
          <BrandLockup size="auth" showOnra />
        </div>
        <div className={styles.headerCenter}>
          <p className={styles.eyebrow}>Live ao vivo</p>
          <h1 className={styles.headline}>
            {headlineLines.length === 1 ? (
              <span className={styles.headlineAccent}>{headlineLines[0]}</span>
            ) : (
              <>
                <span className={styles.headlineLead}>{headlineLines[0]}</span>
                <br />
                <span className={styles.headlineAccent}>{headlineLines[1]}</span>
              </>
            )}
          </h1>
          {subheadline ? <p className={styles.subheadline}>{subheadline}</p> : null}
          {urgency ? <p className={styles.urgency}>{urgency}</p> : null}
          <p className={styles.when}>
            <span className={styles.whenInner}>{livePublicWhenLine(page.eventDate, page.eventTime)}</span>
          </p>
          {!confirmed ? (
            <Button type="button" className={styles.heroCta} onClick={scrollToSignup}>
              Garanta sua vaga
            </Button>
          ) : null}
        </div>
      </header>

      {hasYoutube ? (
        <section className={styles.videoBleed} aria-label="Vídeo da live">
          <YoutubeEmbed video={youtubeId} title={displayTitle} aspect="landscape" />
        </section>
      ) : null}

      <div className={styles.body}>
        {(page.script ?? '').trim() ? (
          <section className={styles.script} aria-label="Roteiro">
            <p className={styles.sectionKicker}>Roteiro</p>
            <h2>O que vai rolar</h2>
            <pre className={styles.scriptBody}>{page.script}</pre>
          </section>
        ) : null}

        {!confirmed && (page.script ?? '').trim() ? (
          <div className={styles.midCta}>
            <Button type="button" className={styles.cta} onClick={scrollToSignup}>
              Garanta sua vaga
            </Button>
          </div>
        ) : null}

        {testimonials.length > 0 ? (
          <section className={styles.testimonials} aria-label="Depoimentos">
            <p className={styles.sectionKicker}>Quem já viveu</p>
            <details className={styles.accordionBlock}>
              <summary className={styles.accordionSummary}>Depoimentos</summary>
              <ul className={styles.testimonialList}>
                {testimonials.map((item, index) => {
                  const photo = (item.photoUrl ?? '').trim()
                  return (
                    <li key={`testimonial-${index}`} className={styles.testimonialCard}>
                      {photo ? (
                        <img className={styles.testimonialPhoto} src={photo} alt="" loading="lazy" />
                      ) : (
                        <span className={styles.testimonialAvatar} aria-hidden>
                          {(item.name ?? '?').trim().charAt(0).toUpperCase() || '?'}
                        </span>
                      )}
                      <div className={styles.testimonialBody}>
                        <p className={styles.testimonialText}>{(item.text ?? '').trim()}</p>
                        <p className={styles.testimonialName}>{(item.name ?? '').trim()}</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </details>
          </section>
        ) : null}

        {!confirmed && testimonials.length > 0 ? (
          <div className={styles.midCta}>
            <Button type="button" className={styles.cta} onClick={scrollToSignup}>
              Garanta sua vaga
            </Button>
          </div>
        ) : null}

        {faqItems.length > 0 ? (
          <section className={styles.faq} aria-label="Perguntas frequentes">
            <p className={styles.sectionKicker}>Dúvidas</p>
            <h2>Perguntas frequentes</h2>
            <div className={styles.faqList}>
              {faqItems.map((item, index) => (
                <details key={`faq-${index}`} className={styles.faqItem}>
                  <summary>{(item.question ?? '').trim() || 'Pergunta'}</summary>
                  <p>{(item.answer ?? '').trim()}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        {page.showSocialProof && page.socialProofNames.length > 0 ? (
          <section className={styles.proof} aria-label="Quem já garantiu vaga">
            <p className={styles.sectionKicker}>Prova social</p>
            <h2>Já confirmaram vaga</h2>
            <ul>
              {page.socialProofNames.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {confirmed ? (
          <section className={styles.done} id="garantir-vaga">
            <p>Sua vaga está garantida.</p>
            {externalUrl ? (
              <p>
                <a href={externalUrl} target="_blank" rel="noreferrer">
                  Abrir a live
                </a>
              </p>
            ) : null}
          </section>
        ) : (
          <form id="garantir-vaga" className={styles.formCard} onSubmit={(event) => void onConfirm(event)}>
            <p className={styles.sectionKicker}>Inscrição</p>
            <h2>Garanta sua vaga</h2>
            <p className={styles.formLead}>Leva menos de um minuto. A confirmação chega na hora.</p>
            <Field label="Nome" name="name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Field
              label="E-mail"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Field
              label="Telefone"
              name="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            <ErrorText message={save.error} />
            <Button type="submit" className={styles.cta} disabled={save.busy}>
              {save.busy ? 'Confirmando…' : 'Garanta sua vaga'}
            </Button>
            {guarantee ? <p className={styles.guarantee}>{guarantee}</p> : null}
          </form>
        )}

        <p className={styles.footerMark}>Vivendo bem o presente, planejando um futuro melhor.</p>
      </div>
    </main>
  )
}
