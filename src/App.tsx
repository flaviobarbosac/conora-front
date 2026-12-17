import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { lazy, useEffect, useState } from 'react'
import { familyApi } from './api/finance'
import { needsWelcomeVideoCatchUp } from './lib/onboardingFlow'
import { getAccessToken } from './api/client'
import { listenNativeShare } from './share/receiveShare'
import { listenAppLinks } from './lib/appLinks'
import { listenPushOpens } from './lib/pushNotifications'
import { guestAuthPath } from './lib/deviceIdentity'
import { useAuth } from './auth/AuthProvider'
import { isConsoleOperator } from './auth/consoleAccess'
import { ConfirmDialogHost } from './components/ConfirmDialog'
import { SaveToastHost } from './components/SaveToast'
import { Splash } from './components/Splash'
import { RequirePlanAccess } from './components/PlanAccessGate'
import { UnsavedChangesProvider } from './hooks/useUnsavedChanges'
import { AppShell } from './layouts/AppShell'
import { ConsoleLayout } from './layouts/ConsoleLayout'
import { AdminPage } from './pages/AdminPage'
import { ConsoleAbandonmentPage } from './pages/ConsoleAbandonmentPage'
import { ConsoleFeedbackPage } from './pages/ConsoleFeedbackPage'
import { ConsoleJornadaTiposPage } from './pages/ConsoleJornadaTiposPage'
import { ConsoleMapPage } from './pages/ConsoleMapPage'
import { ConsoleUsersPage } from './pages/ConsoleUsersPage'
import { ConsoleComunicacaoPage } from './pages/ConsoleComunicacaoPage'
import { LivePublicPage } from './pages/LivePublicPage'
import { ConsolePage } from './pages/ConsolePage'
import { FeedbackRespostaPage } from './pages/FeedbackRespostaPage'
import { FeedbacksPage } from './pages/FeedbacksPage'
import { ApresentacaoPage } from './pages/ApresentacaoPage'
import { ApresentacaoVariantesPage } from './pages/apresentacao/ApresentacaoVariantesPage'
import { DiagnosisPage } from './pages/DiagnosisPage'
import { HelpPage } from './pages/HelpPage'
import { HelpTutorialPage } from './pages/HelpTutorialPage'
import { ReleaseNotesPage } from './pages/ReleaseNotesPage'
import { HomePage } from './pages/HomePage'
import { ImportPage } from './pages/ImportPage'
import { StatementImportPage } from './pages/StatementImportPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { LoginPage } from './pages/LoginPage'
import { MembersPage } from './pages/MembersPage'
import { MarcosPage } from './pages/MarcosPage'
import { MonthPage } from './pages/MonthPage'
import { BudgetAttentionPage } from './pages/BudgetAttentionPage'
import { MorePage } from './pages/MorePage'
import { OnboardingPage } from './pages/OnboardingPage'
import { OwnerTransferPage } from './pages/OwnerTransferPage'
import { PatrimonyDetailPage } from './pages/PatrimonyDetailPage'
import { PatrimonyPage } from './pages/PatrimonyPage'
import { PatrimonyStatementPage } from './pages/PatrimonyStatementPage'
import { ContractPage } from './pages/ContractPage'
import { PlanPage } from './pages/PlanPage'
import { ChangePasswordPage } from './pages/ChangePasswordPage'
import { ProfilePage } from './pages/ProfilePage'
import { ProjectDetailPage } from './pages/ProjectDetailPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { VerifyEmailPage } from './pages/VerifyEmailPage'
import { WelcomePage } from './pages/WelcomePage'
import { RetrospectivePage } from './pages/RetrospectivePage'
import { PushPermissionCatchUp } from './components/PushPermissionCatchUp'
import { PriorTrackingPage } from './pages/PriorTrackingPage'
import { SettingsPage } from './pages/SettingsPage'
import { ShareTargetPage } from './pages/ShareTargetPage'
import { WhatsAppPage } from './pages/WhatsAppPage'
import { GroupInvitePage } from './pages/GroupInvitePage'

const AccountsPage = lazy(() =>
  import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })),
)
const BudgetPage = lazy(() =>
  import('./pages/BudgetPage').then((m) => ({ default: m.BudgetPage })),
)
const CategoriesPage = lazy(() =>
  import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage })),
)
const EntriesPage = lazy(() =>
  import('./pages/EntriesPage').then((m) => ({ default: m.EntriesPage })),
)
const RaioXPage = lazy(() =>
  import('./pages/RaioXPage').then((m) => ({ default: m.RaioXPage })),
)

function RequireAuth() {
  const { session, authReady } = useAuth()
  const location = useLocation()
  if (!authReady) {
    return null
  }
  if (!session) {
    const returnTo = `${location.pathname}${location.search}`
    if (returnTo.startsWith('/console/feedback/')) {
      const auth = guestAuthPath()
      const sep = auth.includes('?') ? '&' : '?'
      return <Navigate to={`${auth}${sep}returnTo=${encodeURIComponent(returnTo)}`} replace />
    }
    return <Navigate to={guestAuthPath()} replace />
  }
  return <Outlet />
}

function RequireConsole() {
  const { session } = useAuth()
  if (!isConsoleOperator(session?.email)) {
    return <Navigate to="/" replace />
  }
  return <Outlet />
}

function RequireOnboarding() {
  const { session, authReady } = useAuth()
  const [ready, setReady] = useState(false)
  const [needsOnboarding, setNeedsOnboarding] = useState(false)
  const [needsWelcomeVideo, setNeedsWelcomeVideo] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!authReady) {
      return
    }
    let cancelled = false
    async function check() {
      if (!session) {
        setNeedsOnboarding(false)
        setNeedsWelcomeVideo(false)
        setProfileError(null)
        setReady(true)
        return
      }
      try {
        const profile = await familyApi.profile()
        if (!cancelled) {
          setProfileError(null)
          setNeedsOnboarding(!profile.onboardingCompleted)
          setNeedsWelcomeVideo(needsWelcomeVideoCatchUp(profile))
          setReady(true)
        }
      } catch (caught) {
        if (cancelled) {
          return
        }
        const message = caught instanceof Error ? caught.message : ''
        const expired = !getAccessToken() || /sessão expirada|não autenticado|nao autenticado|não autorizado|unauthorized/i.test(message)
        setNeedsOnboarding(false)
        setNeedsWelcomeVideo(false)
        setProfileError(expired ? null : message || 'Não foi possível carregar o perfil.')
        setReady(true)
      }
    }
    void check()
    function onChanged() {
      setReady(false)
      void check()
    }
    window.addEventListener('conora:profile-changed', onChanged)
    return () => {
      cancelled = true
      window.removeEventListener('conora:profile-changed', onChanged)
    }
  }, [session, authReady, attempt])

  if (!authReady || !ready) {
    return <p>Carregando…</p>
  }
  if (!session) {
    return null
  }
  if (profileError) {
    return (
      <p>
        {profileError}{' '}
        <button type="button" onClick={() => { setReady(false); setAttempt((value) => value + 1) }}>
          Tentar de novo
        </button>
      </p>
    )
  }
  if (needsOnboarding) {
    return <Navigate to="/onboarding" replace />
  }
  if (needsWelcomeVideo) {
    return <Navigate to="/onboarding?welcome=1" replace />
  }
  return <Outlet />
}

export default function App() {
  const [splashDone, setSplashDone] = useState(false)
  const navigate = useNavigate()

  useEffect(() => listenNativeShare(() => navigate('/compartilhar')), [navigate])
  useEffect(() => listenAppLinks((route) => navigate(route)), [navigate])
  useEffect(() => listenPushOpens((route) => navigate(route)), [navigate])

  return (
    <UnsavedChangesProvider>
      {splashDone ? null : <Splash onFinished={() => setSplashDone(true)} />}
      <ConfirmDialogHost />
      <SaveToastHost />
      <PushPermissionCatchUp />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="/validar-email" element={<VerifyEmailPage />} />
        <Route path="/bem-vindo" element={<WelcomePage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/apresentacao" element={<ApresentacaoPage />} />
        <Route path="/apresentacao/:variante" element={<ApresentacaoVariantesPage />} />
        <Route path="/compartilhar" element={<ShareTargetPage />} />
        <Route path="/grupo/convite/:token" element={<GroupInvitePage />} />
        <Route path="/grupo/bem-vindo" element={<Navigate to="/membros" replace />} />
        <Route path="/live/:slug" element={<LivePublicPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/grupo/owner/:token" element={<OwnerTransferPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<RequireOnboarding />}>
            <Route element={<RequirePlanAccess />}>
              <Route element={<AppShell />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/lancamentos/extrato" element={<StatementImportPage />} />
                <Route path="/lancamentos/*" element={<EntriesPage />} />
                <Route path="/raio-x" element={<RaioXPage />} />
                <Route path="/atencao" element={<BudgetAttentionPage />} />
                <Route path="/orcamento" element={<BudgetPage />} />
                <Route path="/contas" element={<AccountsPage />} />
                <Route path="/cartoes" element={<AccountsPage />} />
                <Route path="/projetos" element={<ProjectsPage />} />
                <Route path="/projetos/:id" element={<ProjectDetailPage />} />
                <Route path="/relatorios" element={<MorePage />} />
                <Route path="/marcos" element={<MarcosPage />} />
                <Route path="/retrospectiva" element={<RetrospectivePage />} />
                <Route path="/diagnostico" element={<DiagnosisPage />} />
                <Route path="/categorias" element={<CategoriesPage />} />
                <Route path="/plano-de-contas" element={<Navigate to="/categorias" replace />} />
                <Route path="/patrimonio" element={<PatrimonyPage />} />
                <Route path="/patrimonio/:id/extrato" element={<PatrimonyStatementPage />} />
                <Route path="/patrimonio/:id" element={<PatrimonyDetailPage />} />
                <Route path="/membros" element={<MembersPage />} />
                <Route path="/plano" element={<PlanPage />} />
                <Route path="/plano/contrato" element={<ContractPage />} />
                <Route path="/operacao" element={<AdminPage />} />
                <Route path="/ajuda" element={<HelpPage />} />
                <Route path="/ajuda/video/:slug" element={<HelpTutorialPage />} />
                <Route path="/novidades" element={<ReleaseNotesPage />} />
                <Route path="/perfil" element={<ProfilePage />} />
                <Route path="/perfil/senha" element={<ChangePasswordPage />} />
                <Route path="/configuracoes" element={<SettingsPage />} />
                <Route path="/jornada/como-controlava" element={<PriorTrackingPage />} />
                <Route path="/feedbacks" element={<FeedbacksPage />} />
                <Route path="/feedbacks/:id" element={<FeedbackRespostaPage />} />
                <Route element={<RequireConsole />}>
                  <Route path="/console" element={<ConsoleLayout />}>
                    <Route index element={<Navigate to="metodo" replace />} />
                    <Route path="metodo" element={<ConsolePage section="metodo" />} />
                    <Route path="engajamento" element={<ConsolePage section="engajamento" />} />
                    <Route path="tendencias" element={<ConsolePage section="tendencias" />} />
                    <Route path="saude" element={<ConsolePage section="saude" />} />
                    <Route path="feedback" element={<ConsoleFeedbackPage />} />
                    <Route path="feedback/:id" element={<ConsoleFeedbackPage />} />
                    <Route path="abandonamento" element={<ConsoleAbandonmentPage />} />
                    <Route path="jornada-tipos" element={<ConsoleJornadaTiposPage />} />
                    <Route path="mapa" element={<ConsoleMapPage />} />
                    <Route path="usuarios" element={<ConsoleUsersPage />} />
                    <Route path="comunicacao" element={<ConsoleComunicacaoPage />} />
                  </Route>
                </Route>
                <Route path="/whatsapp" element={<WhatsAppPage />} />
                <Route path="/importar" element={<ImportPage />} />
                <Route path="/mes" element={<MonthPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Route>
          </Route>
        </Route>
      </Routes>
    </UnsavedChangesProvider>
  )
}
