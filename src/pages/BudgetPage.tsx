import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { receiptsApi, type ReceiptIntake } from '../api/finance'
import { ReceiptClassifyDialog } from '../components/ReceiptClassifyDialog'
import {
  ReceiptReadingOverlay,
  WordLancamento,
  WordOrcamento,
} from '../components/ReceiptReadingOverlay'
import {
  askIncompletePhoto,
  isPickCancelled,
  isReceiptReadyToPersist,
  pauseForDestinationCue,
  peekPendingIntakeId,
  PHOTO_CLEARER,
  pickReceiptMedia,
  pollReceiptSettled,
  setPendingIntakeId,
  setReceiptRerouteHint,
  showPickFailure,
  takePendingIntakeId,
  takeReceiptRerouteHint,
  uploadPendingShare,
} from '../lib/receiptFlow'
import { peekPendingShare, takePendingShare } from '../share/pendingShare'
import { resetMobileViewport } from '../lib/resetMobileViewport'
import { isNativeApp } from '../lib/platform'
import { scanReceipt, fileFromPending } from '../camera/scanReceipt'
import { shrinkReceiptFile } from '../lib/receiptImage'
import { CompetencePicker } from '../components/CompetencePicker'
import { LandscapeHint } from '../components/LandscapeHint'
import { PageHeader } from '../components/PageHeader'
import { ScanPurposeSheet, type ScanPurposeChoice } from '../components/ScanPurposeSheet'
import { Button } from '../components/ui/Button'
import { ErrorText, Loading } from '../components/ui/Feedback'
import { useAction } from '../hooks/useAction'
import { useBudgetPageController } from '../hooks/useBudgetPageController'
import { confirmDestructive } from '../lib/confirm'
import { showSaveToast } from '../lib/saveToast'
import { formatCompetence } from '../lib/format'
import { budgetsApi } from '../api/finance'
import pageStyles from './pageStyles'
import budgetStyles from './budget/budget.module.css'
import { BudgetTreeEditor } from './budget/BudgetPagePanels'

const styles = { ...pageStyles, ...budgetStyles }

/** Container: route/data via hook; boleto orchestration stays here; tree is presentational panel. */
export function BudgetPage() {
  const navigate = useNavigate()
  const {
    searchParams,
    setSearchParams,
    focusCategoryId,
    returnTo,
    ym,
    setYm,
    scope,
    confirmLeave,
    isDirty,
    budget,
    year,
    yearData,
    categories,
    projects,
    monthStatus,
  } = useBudgetPageController()

  const copy = useAction()
  const canEditBudget = budget.data?.canEdit !== false
  const monthClosed = Boolean(monthStatus.data?.isClosed)
  const canEdit = canEditBudget && !monthClosed
  const [boletoBusy, setBoletoBusy] = useState(false)
  // State is too slow to stop a second call in the same tick; this keeps one photo from being sent twice.
  const boletoRunning = useRef(false)
  const [boletoError, setBoletoError] = useState<string | null>(null)
  const [boletoIntake, setBoletoIntake] = useState<ReceiptIntake | null>(null)
  const [boletoClassifyOpen, setBoletoClassifyOpen] = useState(false)
  const [boletoRerouteHint, setBoletoRerouteHint] = useState<'to-budget' | 'to-expense' | null>(null)
  const [readingPurpose, setReadingPurpose] = useState<'Expense' | 'BudgetBoleto'>('BudgetBoleto')
  const [readingRerouted, setReadingRerouted] = useState(false)
  const [scanSheetOpen, setScanSheetOpen] = useState(false)

  async function finishBoleto(intake: ReceiptIntake) {
    if (intake.status === 'Processing') {
      setBoletoError('Ainda estou lendo a foto. Tente de novo em instantes.')
      return
    }
    if (intake.purpose === 'Expense') {
      setReadingPurpose('Expense')
      setReadingRerouted(true)
      setPendingIntakeId(intake.id)
      setReceiptRerouteHint('to-expense')
      await pauseForDestinationCue()
      navigate('/lancamentos?novo=1&recibo=1', { replace: true })
      return
    }
    if (intake.status === 'Failed') {
      setBoletoError(intake.failureReason ?? 'Não foi possível ler o boleto.')
      takePendingIntakeId()
      return
    }
    if (intake.status === 'Confirmed') {
      takePendingIntakeId()
      const competence = intake.budgetCompetenceYm
      showSaveToast(
        competence
          ? `Despesa a pagar no orçamento de ${formatCompetence(competence)}.`
          : 'Boleto provisionado no orçamento.',
      )
      if (competence && competence !== ym) {
        setYm(competence)
      } else {
        budget.reload()
        yearData.reload()
      }
      return
    }
    setBoletoBusy(false)
    const photoChoice = await askIncompletePhoto(intake)
    if (photoChoice === 'clearer') {
      setBoletoError(PHOTO_CLEARER)
      takePendingIntakeId()
      return
    }
    if (
      intake.needsClassification ||
      intake.status === 'NeedsClassification' ||
      (intake.status === 'Ready' && !intake.proposedCategoryId && !intake.proposedCategoryCode)
    ) {
      setBoletoRerouteHint(takeReceiptRerouteHint())
      setBoletoIntake(intake)
      setBoletoClassifyOpen(true)
      return
    }
    if (isReceiptReadyToPersist(intake)) {
      try {
        const confirmed = await receiptsApi.confirmBudget(intake.id, {})
        takePendingIntakeId()
        showSaveToast(`Despesa a pagar no orçamento de ${formatCompetence(confirmed.competenceYm)}.`)
        if (confirmed.competenceYm !== ym) {
          setYm(confirmed.competenceYm)
        } else {
          budget.reload()
          yearData.reload()
        }
        return
      } catch {
        const latest = await receiptsApi.get(intake.id)
        if (latest.status === 'Confirmed') {
          takePendingIntakeId()
          const competence = latest.budgetCompetenceYm
          showSaveToast(
            competence
              ? `Despesa a pagar no orçamento de ${formatCompetence(competence)}.`
              : 'Boleto provisionado no orçamento.',
          )
          if (competence && competence !== ym) {
            setYm(competence)
          } else {
            budget.reload()
            yearData.reload()
          }
          return
        }
        setBoletoRerouteHint(takeReceiptRerouteHint())
        setBoletoIntake(latest)
        setBoletoClassifyOpen(true)
        return
      }
    }
    setBoletoError('Classifique o boleto para gravar no orçamento.')
  }

  async function runBoletoScan() {
    if (boletoBusy || !canEdit || monthClosed) return
    setBoletoBusy(true)
    setReadingPurpose('BudgetBoleto')
    setReadingRerouted(false)
    setBoletoError(null)
    resetMobileViewport()
    try {
      // Native: camera. Web: file/PDF picker. One button covers both.
      const file = isNativeApp()
        ? await fileFromPending(
            await scanReceipt({
              header: 'Boleto',
              photo: 'Galeria',
              picture: 'Câmera',
            }),
          )
        : await shrinkReceiptFile(await pickReceiptMedia())
      resetMobileViewport()
      const created = await receiptsApi.upload(file, file.name || 'boleto.jpg', 'App', 'BudgetBoleto')
      const intake = await pollReceiptSettled(created.id)
      setReadingPurpose(intake.purpose)
      await finishBoleto(intake)
    } catch (error) {
      // Closing the camera or the picker is not an error.
      setBoletoError(isPickCancelled(error) ? null : error instanceof Error ? error.message : 'Falha ao enviar a foto.')
    } finally {
      setBoletoBusy(false)
      setReadingRerouted(false)
      resetMobileViewport()
    }
  }

  function onScanPurpose(choice: ScanPurposeChoice) {
    if (choice === 'cupom') {
      void scanReceipt()
        .then(() => navigate('/lancamentos?novo=1&recibo=1'))
        .catch(showPickFailure)
      return
    }
    void runBoletoScan()
  }

  async function bootstrapPendingBoleto() {
    if (boletoBusy || boletoRunning.current) return
    let intakeId = peekPendingIntakeId()
    if (!intakeId && !peekPendingShare()) return
    boletoRunning.current = true
    setBoletoBusy(true)
    setReadingPurpose('BudgetBoleto')
    setReadingRerouted(false)
    setBoletoError(null)
    resetMobileViewport()
    try {
      if (!intakeId) {
        const share = peekPendingShare()
        if (!share) return
        const created = await uploadPendingShare(share, 'App', 'BudgetBoleto')
        takePendingShare()
        intakeId = created.id
      }
      const intake = await pollReceiptSettled(intakeId)
      setReadingPurpose(intake.purpose)
      await finishBoleto(intake)
    } catch (error) {
      setBoletoError(error instanceof Error ? error.message : 'Falha ao processar o boleto.')
    } finally {
      boletoRunning.current = false
      setBoletoBusy(false)
      setReadingRerouted(false)
      resetMobileViewport()
    }
  }

  useEffect(() => {
    if (searchParams.get('recibo') !== '1') return
    const next = new URLSearchParams(searchParams)
    next.delete('recibo')
    setSearchParams(next, { replace: true })
    void bootstrapPendingBoleto()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  async function changeYm(next: string) {
    if (next === ym) return
    if (isDirty && !(await confirmLeave())) return
    setYm(next)
  }

  async function copyPrevious() {
    if (isDirty && !(await confirmLeave())) return
    const hasPlanned = (budget.data?.lines ?? []).some(
      (line) => !line.isGroup && Math.abs(line.plannedAmount) > 0.001,
    )
    let overwrite = false
    if (hasPlanned) {
      overwrite = await confirmDestructive(
        'Este mês já tem valores previstos. Deseja sobrescrever com o mês anterior?',
        {
          title: 'Copiar mês anterior',
          confirmLabel: 'Sobrescrever',
          cancelLabel: 'Só contas vazias',
          danger: false,
        },
      )
    }
    if (await copy.run(() => budgetsApi.copyPrevious(ym, overwrite))) {
      showSaveToast(
        overwrite ? 'Orçamento copiado do mês anterior.' : 'Contas vazias preenchidas com o mês anterior.',
      )
      budget.reload()
      yearData.reload()
    }
  }

  const data = budget.data
  // Only when Orçamento was opened from Raio-X (returnTo query from that click).
  const canReturnToRaioX = Boolean(returnTo)

  function goBackToRaioX() {
    if (!returnTo) {
      return
    }
    navigate(returnTo)
  }

  return (
    <div className={styles.page}>
      <LandscapeHint screen="orcamento" />
      <div className={styles.budgetTop}>
      <PageHeader
        kicker="Planejamento"
        title="Orçamento"
        actions={
          <>
            {canReturnToRaioX ? (
              <Button variant="secondary" onClick={goBackToRaioX}>
                Voltar pro Raio-X
              </Button>
            ) : null}
          </>
        }
      />
      <div className={styles.budgetMonthStack}>
        <CompetencePicker value={ym} onChange={(next) => void changeYm(next)} />
        <div className={styles.budgetHeaderActions}>
          <Button
            variant="secondary"
            disabled={boletoBusy || !canEdit || monthClosed}
            onClick={() => setScanSheetOpen(true)}
          >
            {boletoBusy ? 'Lendo foto…' : 'Enviar Foto'}
          </Button>
          <Button variant="secondary" disabled={copy.busy || !canEdit} onClick={() => void copyPrevious()}>
            Copiar mês anterior
          </Button>
          <Button
            variant={monthClosed ? 'secondary' : 'danger'}
            onClick={() => navigate(`/mes?competenceYm=${encodeURIComponent(ym)}`)}
          >
            {monthClosed ? 'Reabrir mês' : 'Fechar mês'}
          </Button>
        </div>
      </div>
      </div>
      <ReceiptReadingOverlay
        open={boletoBusy}
        purpose={readingPurpose}
        rerouted={readingRerouted}
        message={
          readingRerouted ? (
            <>
              Com valor pago: isso é um <WordLancamento />, não um <WordOrcamento />. Abrindo para
              escolher conta e categoria…
            </>
          ) : (
            <>
              Identificando se é boleto (<WordOrcamento />) ou cupom (<WordLancamento />).
            </>
          )
        }
      />
      <ErrorText
        message={
          boletoError ??
          budget.error ??
          copy.error ??
          categories.error ??
          yearData.error ??
          projects.error ??
          monthStatus.error
        }
      />
      <ScanPurposeSheet
        open={scanSheetOpen}
        includeCupom
        onClose={() => setScanSheetOpen(false)}
        onChoose={onScanPurpose}
      />
      <ReceiptClassifyDialog
        open={boletoClassifyOpen}
        intake={boletoIntake}
        rerouteHint={boletoRerouteHint}
        onClose={() => {
          setBoletoClassifyOpen(false)
          setBoletoRerouteHint(null)
        }}
        onClassified={(intake, draft) => {
          setBoletoClassifyOpen(false)
          setBoletoRerouteHint(null)
          if (intake.purpose === 'Expense') {
            setPendingIntakeId(intake.id)
            setReceiptRerouteHint('to-expense')
            navigate('/lancamentos?novo=1&recibo=1', { replace: true })
            return
          }
          if (intake.status === 'Confirmed') {
            takePendingIntakeId()
            const competence = intake.budgetCompetenceYm
            showSaveToast(
              competence
                ? `Despesa a pagar no orçamento de ${formatCompetence(competence)}.`
                : 'Boleto provisionado no orçamento.',
            )
            if (competence && competence !== ym) {
              setYm(competence)
            } else {
              budget.reload()
              yearData.reload()
            }
            return
          }
          void receiptsApi
            .confirmBudget(intake.id, {
              categoryId: intake.proposedCategoryId ?? undefined,
              amount: draft.amount,
              occurredAt: draft.occurredAt ?? undefined,
            })
            .then((result) => {
              takePendingIntakeId()
              showSaveToast(
                `Despesa a pagar no orçamento de ${formatCompetence(result.competenceYm)}.` +
                  (result.expenseDay != null ? ` Vencimento dia ${result.expenseDay}.` : ''),
              )
              if (result.competenceYm !== ym) {
                setYm(result.competenceYm)
              } else {
                budget.reload()
                yearData.reload()
              }
            })
            .catch((error: unknown) => {
              setBoletoError(error instanceof Error ? error.message : 'Falha ao gravar o boleto.')
            })
        }}
      />
      {data && monthClosed ? (
        <p className={styles.muted}>
          Mês fechado. Para alterar o previsto, use Reabrir mês.
        </p>
      ) : null}
      {data && !monthClosed && !canEditBudget ? (
        <p className={styles.muted}>Somente o responsável pelo orçamento familiar pode editar o previsto.</p>
      ) : null}
      {budget.loading && !data ? <Loading /> : null}
      {data ? (
        <BudgetTreeEditor
          ym={ym}
          scope={scope}
          canEdit={canEdit}
          budget={data}
          categories={categories.data ?? []}
          categoriesLoading={categories.loading && !categories.data}
          projects={projects.data ?? []}
          year={year}
          yearData={yearData.data}
          focusCategoryId={focusCategoryId}
          onSaved={() => {
            void Promise.all([budget.reload(), yearData.reload(), projects.reload()])
          }}
        />
      ) : null}
    </div>
  )
}
