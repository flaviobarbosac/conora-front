import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { helpApi, type HelpModule } from '../api/finance'
import { PageHeader } from '../components/PageHeader'
import { YoutubeEmbed } from '../components/YoutubeEmbed'
import { Field } from '../components/ui/Field'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useLoad } from '../hooks/useLoad'
import { HELP_TUTORIALS, helpTutorialByModule } from '../lib/helpTutorials'
import { ONBOARDING_INSTRUCTIONS_VIDEO_ID } from '../lib/onboardingVideos'
import help from './HelpPage.module.css'
import styles from './pageStyles'

/** YouTube — Visão geral (Ian e Clara), 16:9. */
const OVERVIEW_VIDEO_ID = 'bCv4RUEXBs4'

const HELP_GROUPS = [
  { id: 'comecar', title: 'Começar', keys: ['onboarding'] },
  {
    id: 'dia-a-dia',
    title: 'Dia a dia',
    keys: ['inicio', 'lancamentos', 'raio-x', 'orcamento', 'diagnostico', 'mes', 'dividas'],
  },
  {
    id: 'cadastros',
    title: 'Cadastros',
    keys: ['contas', 'cartoes', 'categorias', 'projetos', 'patrimonio', 'importar'],
  },
  { id: 'familia', title: 'Família', keys: ['membros', 'familia-primeiro'] },
  {
    id: 'conta',
    title: 'Conta e app',
    keys: ['plano', 'relatorios', 'ian', 'menu', 'configuracoes', 'whatsapp'],
  },
] as const

const SECTION_IDS = new Set([
  'visao-geral',
  'video-resumido',
  'comecar',
  'tutoriais',
  'glossario',
  'dia-a-dia',
  'cadastros',
  'familia',
  'conta',
  'outros',
])

function scrollToHelp(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function ModuleList({
  modules,
  openKey,
  onToggle,
}: {
  modules: HelpModule[]
  openKey: string | null
  onToggle: (update: (current: string | null) => string | null) => void
}) {
  if (modules.length === 0) return null
  return (
    <div className={help.modules}>
      {modules.map((module) => (
        <ModuleCard
          key={module.key}
          module={module}
          open={openKey === module.key}
          onToggle={() => onToggle((current) => (current === module.key ? null : module.key))}
        />
      ))}
    </div>
  )
}

function matchesQuery(module: HelpModule, query: string): boolean {
  if (!query) return true
  const q = query.toLowerCase()
  if (module.title.toLowerCase().includes(q) || module.summary.toLowerCase().includes(q)) return true
  const tutorial = helpTutorialByModule(module.key)
  if (
    tutorial &&
    (tutorial.title.toLowerCase().includes(q) ||
      tutorial.blurb.toLowerCase().includes(q) ||
      tutorial.slug.toLowerCase().includes(q))
  ) {
    return true
  }
  return module.fields.some(
    (field) => field.name.toLowerCase().includes(q) || field.description.toLowerCase().includes(q),
  )
}

function ModuleCard({
  module,
  open,
  onToggle,
}: {
  module: HelpModule
  open: boolean
  onToggle: () => void
}) {
  const tutorial = helpTutorialByModule(module.key)
  return (
    <article className={help.module} id={module.key}>
      <button
        type="button"
        className={help.moduleToggle}
        aria-expanded={open}
        onClick={onToggle}
      >
        <span>
          <span className={help.moduleTitleRow}>
            <h3 className={help.moduleTitle}>{module.title}</h3>
            {tutorial ? <span className={help.videoBadge}>Vídeo</span> : null}
          </span>
          <p className={help.moduleSummary}>{module.summary}</p>
        </span>
        <span className={help.moduleChevron} aria-hidden="true">
          {open ? '−' : '+'}
        </span>
      </button>
      {open ? (
        <>
          {tutorial ? (
            <div className={help.tutorialCallout}>
              <Link to={`/ajuda/video/${tutorial.slug}`} className={help.tutorialCta}>
                <span className={help.tutorialCtaLabel}>Assistir ao vídeo</span>
                <span className={help.tutorialCtaTitle}>{tutorial.title}</span>
                <span className={help.tutorialCtaBody}>{tutorial.blurb}</span>
              </Link>
            </div>
          ) : null}
          <dl className={help.fields}>
            {module.fields.map((field) => (
              <div key={`${module.key}-${field.name}`} className={help.field}>
                <dt className={help.fieldName}>{field.name}</dt>
                <dd className={help.fieldBody}>{field.description}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : null}
    </article>
  )
}

export function HelpPage() {
  const helpData = useLoad(() => helpApi.get(), [])
  const [query, setQuery] = useState('')
  const [openKey, setOpenKey] = useState<string | null>(() => {
    const hash = typeof window === 'undefined' ? '' : window.location.hash.replace('#', '')
    if (!hash || SECTION_IDS.has(hash)) return null
    return hash
  })

  const data = helpData.data
  const q = query.trim()

  const groups = useMemo(() => {
    const modules = data?.modules ?? []
    const used = new Set<string>()
    const grouped: { id: string; title: string; items: HelpModule[] }[] = HELP_GROUPS.map((group) => {
      const items = group.keys
        .map((key) => modules.find((module) => module.key === key))
        .filter((module): module is HelpModule => Boolean(module))
        .filter((module) => matchesQuery(module, q))
      for (const item of items) used.add(item.key)
      return { id: group.id, title: group.title, items }
    })
    const rest = modules.filter((module) => !used.has(module.key) && matchesQuery(module, q))
    if (rest.length > 0) {
      grouped.push({ id: 'outros', title: 'Outros', items: rest })
    }
    return grouped.filter((group) => group.id === 'comecar' || group.items.length > 0)
  }, [data, q])

  const glossary = useMemo(() => {
    if (!data?.glossary) return []
    const lower = q.toLowerCase()
    if (!lower) return data.glossary
    return data.glossary.filter(
      (term) => term.term.toLowerCase().includes(lower) || term.definition.toLowerCase().includes(lower),
    )
  }, [data, q])

  const visibleTutorials = useMemo(() => {
    if (!q) return HELP_TUTORIALS
    const lower = q.toLowerCase()
    return HELP_TUTORIALS.filter(
      (item) =>
        item.title.toLowerCase().includes(lower) ||
        item.blurb.toLowerCase().includes(lower) ||
        item.moduleKey.toLowerCase().includes(lower) ||
        item.slug.toLowerCase().includes(lower),
    )
  }, [q])

  // Deep-link: open module (if hash is a module) and scroll when content is ready.
  useEffect(() => {
    if (!data) return
    const hash = window.location.hash.replace('#', '')
    if (!hash) return
    if (!SECTION_IDS.has(hash)) setOpenKey(hash)

    let cancelled = false
    const tryScroll = (attempt: number) => {
      if (cancelled) return
      const el = document.getElementById(hash)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      if (attempt < 12) window.setTimeout(() => tryScroll(attempt + 1), 80)
    }
    const start = window.setTimeout(() => tryScroll(0), 50)
    return () => {
      cancelled = true
      window.clearTimeout(start)
    }
  }, [data])

  // Search: open only when a single module matches (avoid exploding every accordion).
  useEffect(() => {
    if (!q) return
    const keys = groups.flatMap((group) => group.items.map((item) => item.key))
    if (keys.length === 1) setOpenKey(keys[0])
  }, [q, groups])

  const indexItems = useMemo(() => {
    const items: { id: string; label: string }[] = [
      { id: 'visao-geral', label: 'Visão geral' },
      { id: 'video-resumido', label: 'Vídeo resumido' },
      { id: 'comecar', label: 'Começar' },
    ]
    for (const group of groups) {
      if (group.id === 'comecar' || group.items.length === 0) continue
      items.push({ id: group.id, label: group.title })
    }
    if (visibleTutorials.length > 0) items.push({ id: 'tutoriais', label: 'Tutoriais' })
    items.push({ id: 'glossario', label: 'Glossário' })
    return items
  }, [groups, visibleTutorials.length])

  return (
    <div className={styles.page}>
      <PageHeader title="Central de ajuda" backTo={{ to: '/', label: '← Início' }} />
      <ErrorText message={helpData.error} />
      {helpData.loading && !data ? <Loading /> : null}
      {data ? (
        <>
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Como o Conora funciona</h2>
            <p className={help.lead}>
              Nada do que você cadastra, lança, marca ou fecha escapa ao Conora — e a sua parte é fazer isso. Cada
              pessoa tem a própria conta e os próprios lançamentos. No grupo familiar, algumas telas somam os dois sem
              misturar o dinheiro de cada um. Escolha um assunto para ir direto ao ponto.
            </p>
            <div className={help.search}>
              <Field
                label="Buscar"
                name="helpSearch"
                placeholder="Módulo, campo, dívidas, WhatsApp…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <nav className={help.index} aria-label="Assuntos da ajuda">
              {indexItems.map((item) => (
                <button key={item.id} type="button" onClick={() => scrollToHelp(item.id)}>
                  {item.label}
                </button>
              ))}
            </nav>
          </section>

          <section id="visao-geral" className={`${styles.section} ${help.group}`}>
            <h2 className={styles.sectionTitle}>Visão geral</h2>
            <p className={help.lead}>
              Em cerca de cinco minutos, o Ian e a Clara mostram o Conora de ponta a ponta. O vídeo cita
              lançamento por voz; no círculo do Início há dois jeitos: foto do comprovante e lançamento manual,
              no lápis.
            </p>
            <YoutubeEmbed video={OVERVIEW_VIDEO_ID} title="Visão geral do Conora" aspect="landscape" />
          </section>

          <section id="video-resumido" className={`${styles.section} ${help.group}`}>
            <h2 className={styles.sectionTitle}>Vídeo resumido</h2>
            <p className={help.lead}>
              O Ian mostra o fluxo do Conora em um vídeo curto, o mesmo das instruções iniciais.
            </p>
            <YoutubeEmbed
              video={ONBOARDING_INSTRUCTIONS_VIDEO_ID}
              title="Vídeo resumido do Conora"
            />
          </section>

          <section id="comecar" className={`${styles.section} ${help.group}`}>
            <h2 className={styles.sectionTitle}>7 passos para começar</h2>
            <ol className={help.steps}>
              {[...data.steps]
                .sort((a, b) => a.order - b.order)
                .map((step) => (
                  <li key={step.key} className={help.step}>
                    <span className={help.stepIndex} aria-hidden="true">
                      {step.order}
                    </span>
                    <div>
                      <h3 className={help.stepTitle}>{step.title}</h3>
                      <p className={help.stepBody}>{step.text}</p>
                    </div>
                  </li>
                ))}
            </ol>
            <ModuleList
              modules={groups.find((group) => group.id === 'comecar')?.items ?? []}
              openKey={openKey}
              onToggle={setOpenKey}
            />
          </section>

          {groups
            .filter((group) => group.id !== 'comecar' && group.items.length > 0)
            .map((group) => (
              <section key={group.id} id={group.id} className={`${styles.section} ${help.group}`}>
                <h2 className={styles.sectionTitle}>{group.title}</h2>
                <ModuleList modules={group.items} openKey={openKey} onToggle={setOpenKey} />
              </section>
            ))}

          {visibleTutorials.length > 0 ? (
            <section id="tutoriais" className={`${styles.section} ${help.group}`}>
              <h2 className={styles.sectionTitle}>Tutoriais em vídeo</h2>
              <p className={help.lead}>
                Vídeos curtos sobre dívidas, WhatsApp e convite para o grupo. Abrem dentro do Conora.
              </p>
              <ul className={help.tutorialList}>
                {visibleTutorials.map((item) => (
                  <li key={item.slug}>
                    <Link to={`/ajuda/video/${item.slug}`} className={help.tutorialCard}>
                      <span className={help.tutorialCardLabel}>Assistir ao vídeo</span>
                      <span className={help.tutorialCardTitle}>{item.title}</span>
                      <span className={help.tutorialCardBody}>{item.blurb}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {q && groups.every((group) => group.items.length === 0) && visibleTutorials.length === 0 ? (
            <p className={help.empty}>Nenhum módulo encontrado para essa busca.</p>
          ) : null}

          <section id="glossario" className={`${styles.section} ${help.group}`}>
            <h2 className={styles.sectionTitle}>Glossário</h2>
            {glossary.length === 0 ? <p className={help.empty}>Nenhum termo encontrado para essa busca.</p> : null}
            <dl className={help.glossary}>
              {glossary.map((term) => (
                <div key={term.key} className={help.glossaryItem}>
                  <dt className={help.glossaryTerm}>{term.term}</dt>
                  <dd className={help.glossaryBody}>{term.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      ) : null}
    </div>
  )
}
