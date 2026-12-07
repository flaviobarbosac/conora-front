import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { familyApi, monthsApi, projectsApi, type LifeProjectScope } from '../api/finance'
import { PaidModuleBadge } from '../components/PaidModuleBadge'
import { PageHeader } from '../components/PageHeader'
import { usePlanAccess } from '../hooks/usePlanAccess'
import { hasFullAccess } from '../lib/freeTier'
import { Pager } from '../components/Pager'
import { CategorySelect } from '../components/CategorySelect'
import { Button } from '../components/ui/Button'
import { Badge, Empty, ErrorText, Loading } from '../components/ui/Feedback'
import { Field } from '../components/ui/Field'
import { MoneyField } from '../components/ui/MoneyField'
import { Select } from '../components/ui/Select'
import { TextArea } from '../components/ui/TextArea'
import { useAction } from '../hooks/useAction'
import { useClientPagination } from '../hooks/useClientPagination'
import { useLoad } from '../hooks/useLoad'
import { useLookups } from '../hooks/useLookups'
import { useRegisterDirty, useUnsavedChanges } from '../hooks/useUnsavedChanges'
import {
  currentCompetence,
  dateToApi,
  formatCompetence,
  formatDate,
  formatMoney,
  formatPercent,
  monthsInclusive,
  parseMoney,
  shiftCompetence,
} from '../lib/format'
import {
  horizonBadgeClass,
  horizonFillClass,
  isProjectExtrapolated,
  LIFE_HORIZONS,
  projectFillClass,
  type HorizonKey,
} from '../lib/lifeHorizon'
import { showSaveToast } from '../lib/saveToast'
import pageStyles from './pageStyles'
import cadastroStyles from './cadastros/cadastros.module.css'
const styles = { ...pageStyles, ...cadastroStyles }

function isHorizon(value: string | null): value is HorizonKey {
  return value === 'short' || value === 'mid' || value === 'long'
}

export function ProjectsPage() {
  const { plan } = usePlanAccess()
  const canWrite = hasFullAccess(plan)
  const { confirmLeave } = useUnsavedChanges()
  const [searchParams, setSearchParams] = useSearchParams()
  const horizonte = isHorizon(searchParams.get('horizonte')) ? searchParams.get('horizonte') : null
  const projects = useLoad(() => projectsApi.list(), [])
  const [showForm, setShowForm] = useState(false)
  const [formDirty, setFormDirty] = useState(false)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')

  useRegisterDirty('projects-form', showForm && formDirty)

  useEffect(() => {
    const next = new URLSearchParams(searchParams)
    let changed = false
    const searchQuery = searchParams.get('search')
    if (searchQuery != null && searchQuery !== '') {
      setSearch(searchQuery)
      setAppliedSearch(searchQuery.trim())
      next.delete('search')
      changed = true
    }
    if (changed) {
      setSearchParams(next, { replace: true })
    }
  }, [searchParams, setSearchParams])

  useEffect(() => {
    if (!showForm) {
      return
    }
    let focusTimer = 0
    const frame = window.requestAnimationFrame(() => {
      const section = document.getElementById('projeto-novo')
      if (!section) {
        return
      }
      section.scrollIntoView({ block: 'start', behavior: 'smooth' })
      focusTimer = window.setTimeout(() => {
        document
          .querySelector<HTMLInputElement>('#projeto-novo input[name="projectName"]')
          ?.focus({ preventScroll: true })
      }, 450)
    })
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(focusTimer)
    }
  }, [showForm])

  async function toggleForm() {
    if (showForm && formDirty && !(await confirmLeave())) {
      return
    }
    if (showForm) {
      setShowForm(false)
      setFormDirty(false)
      return
    }
    setShowForm(true)
  }

  const list = useMemo(() => {
    let all = projects.data ?? []
    if (horizonte) {
      all = all.filter((project) => project.horizon === horizonte)
    }
    const needle = appliedSearch.trim().toLowerCase()
    if (needle) {
      all = all.filter(
        (project) =>
          project.name.toLowerCase().includes(needle) ||
          (project.categoryName?.toLowerCase().includes(needle) ?? false) ||
          (project.detailedDescription?.toLowerCase().includes(needle) ?? false),
      )
    }
    return all
  }, [projects.data, horizonte, appliedSearch])

  const pagination = useClientPagination(list, 10)

  function setHorizonFilter(next: HorizonKey | null) {
    const params = new URLSearchParams()
    if (next) {
      params.set('horizonte', next)
    }
    if (appliedSearch) {
      params.set('search', appliedSearch)
    }
    setSearchParams(params)
  }

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="Cadastros"
        title="Projetos de vida"
        actions={
          <>
            {!canWrite ? <PaidModuleBadge /> : null}
            {canWrite ? (
              <Button onClick={() => void toggleForm()}>
                {showForm ? 'Fechar cadastro' : 'Novo projeto'}
              </Button>
            ) : null}
          </>
        }
      />
      {!canWrite ? (
        <p className={styles.muted}>Você pode ver os projetos. Cadastro e edição ficam nos planos pagos.</p>
      ) : null}

      <div className={`${styles.segmented} ${styles.projectsHorizonFilter}`} role="group" aria-label="Filtro por horizonte">
        <button type="button" aria-pressed={!horizonte} onClick={() => setHorizonFilter(null)}>
          Todos
        </button>
        {LIFE_HORIZONS.map((horizon) => (
          <button
            key={horizon.key}
            type="button"
            aria-pressed={horizonte === horizon.key}
            onClick={() => setHorizonFilter(horizon.key)}
          >
            {horizon.key === 'short' ? 'Curto' : horizon.key === 'mid' ? 'Médio' : 'Longo'}
          </button>
        ))}
      </div>

      <section className={`${styles.horizonBlock} ${styles.projectsHorizonSummary}`} aria-label="Resumo por horizonte">
        <h2 className={styles.sectionTitle}>Resumo</h2>
        {LIFE_HORIZONS.map((horizon) => {
          const items = (projects.data ?? []).filter((project) => project.horizon === horizon.key)
          const goal = items.reduce((sum, project) => sum + project.goalAmount, 0)
          const accumulated = items.reduce((sum, project) => sum + project.accumulatedAmount, 0)
          const percent = goal <= 0 ? 0 : Math.min(100, (accumulated / goal) * 100)
          return (
            <div key={horizon.key} className={styles.horizonRow}>
              <span className={styles.horizonMeta}>
                <strong>{horizon.label}</strong>
                <span>
                  {items.length} {items.length === 1 ? 'projeto' : 'projetos'} · {formatMoney(accumulated)} de{' '}
                  {goal > 0 ? formatMoney(goal) : '—'} · {formatPercent(percent)}
                </span>
              </span>
              <span className={styles.progress} aria-hidden>
                <span
                  className={`${styles.progressFill} ${horizonFillClass(styles, horizon.key)}`}
                  style={{ width: `${percent}%` }}
                />
              </span>
            </div>
          )
        })}
      </section>

      <form
        className={`${styles.toolbar} ${styles.projectsSearchBar}`}
        onSubmit={(event) => {
          event.preventDefault()
          setAppliedSearch(search.trim())
        }}
      >
        <Field
          label="Buscar projetos"
          name="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button type="submit" variant="secondary">
          Buscar
        </Button>
      </form>

      <ErrorText message={projects.error} />
      {projects.loading && !projects.data ? <Loading /> : null}
      {projects.data && list.length === 0 ? (
        <Empty>
          {appliedSearch
            ? 'Nenhum projeto encontrado para a busca.'
            : horizonte
              ? 'Nenhum projeto neste horizonte.'
              : 'Nenhum projeto ainda. Crie o primeiro abaixo.'}
        </Empty>
      ) : null}

      {pagination.pageItems.map((project) => {
        const label = LIFE_HORIZONS.find((item) => item.key === project.horizon)?.label
        const extrapolated = isProjectExtrapolated(project)
        return (
          <Link key={project.id} className={`${styles.section} ${styles.projectDashCard}`} to={`/projetos/${project.id}`}>
            <div className={styles.sectionHead}>
              <span className={styles.rowMain}>
                <strong>
                  {project.name}{' '}
                  <Badge tone={project.scope === 'Group' ? 'info' : 'ok'}>
                    {project.scope === 'Group' ? 'Família' : 'Pessoal'}
                  </Badge>
                  {label && project.horizon ? (
                    <span className={`${styles.badge} ${horizonBadgeClass(styles, project.horizon)}`}>{label}</span>
                  ) : null}
                  {extrapolated ? (
                    <span className={`${styles.badge} ${styles.badge_danger}`}>Acima da meta</span>
                  ) : null}
                </strong>
                <span className={styles.rowSub}>
                  {formatMoney(project.accumulatedAmount)} de {formatMoney(project.goalAmount)}
                  {` · até ${formatDate(project.dueDate)}`}
                  {project.categoryName ? ` · ${project.categoryName}` : ''}
                </span>
              </span>
              <strong>{formatPercent(project.progressPercent)}</strong>
            </div>
            <span className={styles.progress} aria-hidden>
              <span
                className={`${styles.progressFill} ${projectFillClass(styles, project)}`}
                style={{ width: `${Math.min(project.progressPercent, 100)}%` }}
              />
            </span>
            {project.detailedDescription ? (
              <p className={styles.muted}>{project.detailedDescription.slice(0, 140)}{project.detailedDescription.length > 140 ? '…' : ''}</p>
            ) : null}
          </Link>
        )
      })}

      <Pager
        page={pagination.page}
        pageCount={pagination.pageCount}
        total={pagination.total}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
      />

      {showForm && canWrite ? (
        <ProjectForm
          onDirtyChange={setFormDirty}
          onSaved={() => {
            setFormDirty(false)
            setShowForm(false)
            projects.reload()
            window.requestAnimationFrame(() => {
              document
                .getElementById('conteudo-principal')
                ?.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
              window.scrollTo({ top: 0, left: 0, behavior: 'smooth' })
            })
          }}
        />
      ) : null}
    </div>
  )
}

function ProjectForm({
  onDirtyChange,
  onSaved,
}: {
  onDirtyChange?: (dirty: boolean) => void
  onSaved: (id: string) => void
}) {
  const family = useLoad(() => familyApi.group(), [])
  const lookups = useLookups()
  const lifeAccounts = lookups.cashFlowAccounts.filter((account) => account.section === 'LifeProject')
  const [name, setName] = useState('')
  const [detailedDescription, setDetailedDescription] = useState('')
  const [goal, setGoal] = useState('')
  const [dueYm, setDueYm] = useState('')
  const [startYm, setStartYm] = useState(() => shiftCompetence(currentCompetence(), 1))
  const [scope, setScope] = useState<LifeProjectScope>('Personal')
  const [categoryId, setCategoryId] = useState('')
  const action = useAction()
  const hasFamilyGroup = Boolean(family.data?.groupId)
  const currentYm = currentCompetence()
  const defaultStartYm = useState(() => shiftCompetence(currentCompetence(), 1))[0]
  const months = dueYm ? monthsInclusive(startYm, dueYm) : []
  const goalAmount = parseMoney(goal)
  const parcel = months.length > 0 && Number.isFinite(goalAmount) && goalAmount > 0 ? goalAmount / months.length : null

  useEffect(() => {
    const dirty =
      name.trim() !== '' ||
      detailedDescription.trim() !== '' ||
      goal.trim() !== '' ||
      dueYm !== '' ||
      startYm !== defaultStartYm ||
      scope !== 'Personal' ||
      categoryId !== ''
    onDirtyChange?.(dirty)
  }, [name, detailedDescription, goal, dueYm, startYm, defaultStartYm, scope, categoryId, onDirtyChange])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!Number.isFinite(goalAmount) || goalAmount <= 0) {
      action.setError('Informe uma meta maior que zero.')
      return
    }
    if (!categoryId) {
      action.setError('Escolha a categoria.')
      return
    }
    if (!dueYm) {
      action.setError('Informe o prazo.')
      return
    }
    const startStatus = await monthsApi.get(startYm)
    if (startStatus.isClosed) {
      action.setError('O início do rateio não pode ser em um mês já fechado.')
      return
    }
    if (startYm > dueYm) {
      action.setError('O início do rateio não pode ser depois do prazo.')
      return
    }
    const projectScope = scope === 'Group' && hasFamilyGroup ? 'Group' : 'Personal'
    let createdId = ''
    if (
      await action.run(async () => {
        const created = await projectsApi.create({
          name: name.trim(),
          goalAmount,
          dueDate: dateToApi(`${dueYm}-01`),
          contributionStartYm: startYm,
          scope: projectScope,
          categoryId,
          detailedDescription: detailedDescription.trim() || undefined,
        })
        createdId = created.id
      })
    ) {
      showSaveToast('Projeto criado e rateado no orçamento.')
      onSaved(createdId)
    }
  }

  return (
    <section id="projeto-novo" className={`${styles.section} ${styles.projectFormPortrait}`}>
      <h2 className={styles.sectionTitle}>Novo projeto</h2>
      <form className={`${styles.form} ${styles.projectFormStack}`} onSubmit={(event) => void submit(event)}>
        <div className={styles.formWide}>
          <Field label="Nome" name="projectName" required value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className={`${styles.formWide} ${styles.projectDescriptionField}`}>
          <TextArea
            label="Descrição detalhada"
            name="projectDescription"
            rows={6}
            value={detailedDescription}
            onChange={(event) => setDetailedDescription(event.target.value)}
            maxLength={4000}
          />
        </div>
        <CategorySelect
          label="Categoria"
          name="projectCategory"
          required
          value={categoryId}
          onChange={setCategoryId}
          options={lifeAccounts}
          tree={lookups.categories}
          emptyLabel="Selecione"
        />
        <Select
          label="Escopo"
          name="projectScope"
          value={scope}
          onChange={(event) => setScope(event.target.value as LifeProjectScope)}
        >
          <option value="Personal">Pessoal</option>
          <option value="Group" disabled={!hasFamilyGroup}>
            Família (meta do grupo){hasFamilyGroup ? '' : ' — entre no grupo primeiro'}
          </option>
        </Select>
        <MoneyField label="Meta (R$)" name="projectGoal" required value={goal} onChange={setGoal} />
        <Field
          label="Prazo"
          name="projectDue"
          type="month"
          required
          value={dueYm}
          min={startYm || currentYm}
          onChange={(event) => setDueYm(event.target.value)}
        />
        <Field
          label="Início do rateio"
          name="projectStart"
          type="month"
          required
          value={startYm}
          min={shiftCompetence(currentYm, -24)}
          max={dueYm || undefined}
          onChange={(event) => setStartYm(event.target.value)}
        />
        {parcel !== null ? (
          <p className={`${styles.muted} ${styles.formWide}`}>
            Parcela sugerida: {formatMoney(parcel)}/mês · {months.length} {months.length === 1 ? 'mês' : 'meses'} (de{' '}
            {formatCompetence(months[0])} até {formatCompetence(months[months.length - 1])})
          </p>
        ) : null}
        <div className={styles.formWide}>
          <ErrorText message={action.error} />
        </div>
        <div className={styles.formActions}>
          <Button type="submit" disabled={action.busy}>
            Criar projeto
          </Button>
        </div>
      </form>
    </section>
  )
}
