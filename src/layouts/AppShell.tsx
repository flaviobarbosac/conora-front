import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { familyApi, feedbackApi, gamificationApi, pushApi } from '../api/finance'
import { useAuth } from '../auth/AuthProvider'
import { consoleShell } from '../auth/consoleAccess'
import { AlertsBell } from '../components/AlertsBell'
import { BrandLockup } from '../components/BrandLockup'
import { FeedbackOverlay } from '../components/FeedbackOverlay'
import { FeedbackReplyListener } from '../components/FeedbackReplyListener'
import { IanFloatingChat } from '../components/IanFloatingChat'
import { PlanBanner } from '../components/PlanBanner'
import { Skeleton } from '../components/ui/Feedback'
import { Icon } from '../components/ui/Icon'
import { useLoad } from '../hooks/useLoad'
import { usePlanAccess } from '../hooks/usePlanAccess'
import {
  hasJornadaAnswer,
  isJornadaDiagnosticoComplete,
  readJornadaDiagnostico,
  writeJornadaDiagnostico,
  type JornadaDiagnosticoAnswers,
} from '../lib/jornadaDiagnostico'
import { rememberFeedbackOrigin } from '../lib/feedbackScreenContext'
import { trackJourney } from '../lib/journeyTrack'
import { PREFERENCES_CHANGED, readSidebarCollapsed, writeSidebarCollapsed } from '../lib/preferences'
import { applyIanMaturity, maturityAgeFromAchievements } from '../lib/speakPt'
import { CONSOLE_NAV } from '../lib/consoleNav'
import { CADASTROS_ITEMS, NAV_ITEMS } from '../nav'
import { readSharedClient } from '../lib/consultantSession'
import { ALL_THEMES, type ThemeId } from '../theme/themes'
import { useTheme } from '../theme/ThemeProvider'
import styles from './AppShell.module.css'

function initialsFrom(name: string, email: string): string {
  const source = name.trim() || email.split('@')[0] || 'ON'
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase() || 'ON'
}

export function AppShell() {
  const { session, logout } = useAuth()
  const { plan } = usePlanAccess()
  const exportOnly = Boolean(plan?.exportOnlyUntil && new Date(plan.exportOnlyUntil).getTime() > Date.now())
  const { theme, setTheme } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const { pathname } = location
  const sessionEmail = session?.email || 'conta'
  const chrome = consoleShell(sessionEmail, pathname)
  const shared = readSharedClient()
  const profile = useLoad(() => familyApi.profile(), [session?.email, shared?.clientId, shared?.competenceYm])
  const email = shared && profile.data?.email ? profile.data.email : sessionEmail
  const displayName = profile.data?.name?.trim() || email
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)

  useEffect(() => {
    const onProfileChanged = () => profile.reload()
    window.addEventListener('conora:profile-changed', onProfileChanged)
    return () => window.removeEventListener('conora:profile-changed', onProfileChanged)
  }, [profile.reload])

  useEffect(() => {
    let revoked: string | null = null
    let cancelled = false
    if (!profile.data?.hasPhoto) {
      setPhotoUrl(null)
      return
    }
    void familyApi.photoBlob().then((blob) => {
      if (cancelled || !blob) {
        if (!cancelled) setPhotoUrl(null)
        return
      }
      const url = URL.createObjectURL(blob)
      revoked = url
      setPhotoUrl(url)
    })
    return () => {
      cancelled = true
      if (revoked) URL.revokeObjectURL(revoked)
    }
  }, [profile.data?.hasPhoto, profile.data?.photoContentHash])

  useEffect(() => {
    if (profile.data?.themeId) {
      setTheme(profile.data.themeId)
    }
  }, [profile.data?.themeId, setTheme])

  useEffect(() => {
    const stored = profile.data?.jornadaDiagnostico
    if (!profile.data || !stored) return
    const fromAccount: JornadaDiagnosticoAnswers = {
      ...(typeof stored.rendaFixa === 'boolean' ? { rendaFixa: stored.rendaFixa } : {}),
      ...(typeof stored.divida === 'boolean' ? { divida: stored.divida } : {}),
      ...(typeof stored.patrimonio === 'boolean' ? { patrimonio: stored.patrimonio } : {}),
      ...(typeof stored.projetoVida === 'boolean' ? { projetoVida: stored.projetoVida } : {}),
    }
    if (hasJornadaAnswer(fromAccount)) {
      writeJornadaDiagnostico(fromAccount)
      return
    }
    const local = readJornadaDiagnostico()
    if (!local || !isJornadaDiagnosticoComplete(local)) return
    const saved = local
    let cancelled = false
    void familyApi
      .updateJornada({
        answers: {
          rendaFixa: saved.rendaFixa ?? null,
          divida: saved.divida ?? null,
          patrimonio: saved.patrimonio ?? null,
          projetoVida: saved.projetoVida ?? null,
        },
      })
      .then(() => {
        if (!cancelled) profile.reload()
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [profile.data, profile.reload])

  useEffect(() => {
    const prefs = profile.data
    if (!prefs) return
    let cancelled = false
    void gamificationApi.achievements().then((data) => {
      if (cancelled) return
      applyIanMaturity(maturityAgeFromAchievements(data.items), {
        quiet: prefs.quietMode,
        photoEvolutionEnabled: prefs.photoEvolutionEnabled !== false,
      })
    }).catch(() => {
      if (cancelled) return
      applyIanMaturity(0, {
        quiet: prefs.quietMode,
        photoEvolutionEnabled: prefs.photoEvolutionEnabled !== false,
      })
    })
    return () => {
      cancelled = true
    }
  }, [
    profile.data?.quietMode,
    profile.data?.photoEvolutionEnabled,
    profile.data?.usuarioId,
  ])
  const [cadastrosOpen, setCadastrosOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [themesMenuOpen, setThemesMenuOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [feedbackPath, setFeedbackPath] = useState<string | undefined>()
  const profileMenuRef = useRef<HTMLDivElement>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed)
  const [railViewport, setRailViewport] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 1199px)').matches,
  )
  useEffect(() => {
    writeSidebarCollapsed(sidebarCollapsed)
  }, [sidebarCollapsed])

  useEffect(() => {
    function onPreferences() {
      setSidebarCollapsed(readSidebarCollapsed())
    }
    window.addEventListener(PREFERENCES_CHANGED, onPreferences)
    return () => window.removeEventListener(PREFERENCES_CHANGED, onPreferences)
  }, [])

  useEffect(() => {
    rememberFeedbackOrigin(pathname, location.search)
  }, [pathname, location.search])

  useEffect(() => {
    function onOpenFeedback() {
      setFeedbackPath(pathname)
      setFeedbackOpen(true)
    }
    window.addEventListener('conora:open-feedback', onOpenFeedback)
    return () => window.removeEventListener('conora:open-feedback', onOpenFeedback)
  }, [pathname])

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1199px)')
    const apply = () => setRailViewport(media.matches)
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    setProfileMenuOpen(false)
    setThemesMenuOpen(false)
    setMobileNavOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!session) return
    trackJourney(pathname, 'Navigate')
  }, [pathname, session])

  useEffect(() => {
    if (!session) return
    void pushApi.touchOpened().catch(() => undefined)
  }, [session])

  async function applyTheme(themeId: ThemeId) {
    setTheme(themeId)
    const current = profile.data
    if (!current) {
      return
    }
    try {
      await familyApi.updatePreferences({
        themeId,
        quietMode: current.quietMode,
        emailsEnabled: current.emailsEnabled !== false,
        whatsAppNoticesEnabled: current.whatsAppNoticesEnabled !== false,
        reserveTargetMonths: current.reserveTargetMonths,
        monthCloseDay: current.monthCloseDay,
        includeAbsoluteValuesInRetrospective: current.includeAbsoluteValuesInRetrospective,
        voiceEntryConfirm: current.voiceEntryConfirm !== false,
        voiceEnabled: current.voiceEnabled === true,
        spendingTickerEnabled: current.spendingTickerEnabled === true,
        budgetAlertPercent: current.budgetAlertPercent ?? 70,
        photoEvolutionEnabled: current.photoEvolutionEnabled !== false,
        homeJourneyTimelineEnabled: current.homeJourneyTimelineEnabled !== false,
      })
      profile.reload()
      window.dispatchEvent(new Event('conora:profile-changed'))
    } catch {
      // Preview stays; profile reload will restore server theme if save failed.
    }
    // Keep profile menu + themes list open so the user can try another theme fluidly.
  }

  useEffect(() => {
    if (!profileMenuOpen && !mobileNavOpen) {
      return
    }
    function onPointerDown(event: MouseEvent) {
      if (profileMenuOpen && profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false)
        setThemesMenuOpen(false)
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
        setMobileNavOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [profileMenuOpen, mobileNavOpen])

  useEffect(() => {
    if (!mobileNavOpen) {
      return
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [mobileNavOpen])

  const brandCompact = !mobileNavOpen && (sidebarCollapsed || railViewport)

  const cadastrosActive = CADASTROS_ITEMS.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))

  const shellClass = [styles.shell, sidebarCollapsed ? styles.shellCollapsed : ''].filter(Boolean).join(' ')
  const sidebarClass = [
    styles.sidebar,
    sidebarCollapsed && !mobileNavOpen ? styles.sidebarCollapsed : '',
    mobileNavOpen ? styles.sidebarMobileOpen : '',
    chrome.menu ? styles.sidebarConsole : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={shellClass}>
      {mobileNavOpen ? (
        <button
          type="button"
          className={styles.sidebarBackdrop}
          aria-label="Fechar menu"
          onClick={() => setMobileNavOpen(false)}
        />
      ) : null}
      <aside className={sidebarClass} id="menu-lateral">
        <div className={styles.sidebarHead}>
          <BrandLockup size="nav" compact={brandCompact} />
          <button
            type="button"
            className={styles.collapseBtn}
            aria-label={
              mobileNavOpen
                ? 'Fechar menu'
                : sidebarCollapsed
                  ? 'Expandir menu lateral'
                  : 'Recolher menu lateral'
            }
            aria-expanded={mobileNavOpen ? true : !sidebarCollapsed}
            onClick={() => {
              if (mobileNavOpen) {
                setMobileNavOpen(false)
                return
              }
              setSidebarCollapsed((value) => !value)
            }}
          >
            <Icon
              name="chevron"
              size={20}
              className={
                mobileNavOpen || !sidebarCollapsed ? styles.chevronExpanded : styles.chevronCollapsed
              }
            />
          </button>
        </div>
        <nav className={styles.nav} aria-label={chrome.menu ? 'Console' : 'Principal'}>
          {chrome.menu ? null : NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => (isActive ? styles.linkActive : styles.link)}
              title={sidebarCollapsed && !mobileNavOpen ? item.label : undefined}
            >
              {({ isActive }) => (
                <>
                  <Icon name={item.icon} variant={isActive ? 'duo' : 'linear'} size={24} />
                  <span className={styles.linkLabel}>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
          {chrome.menu ? null : (
          <div className={styles.cadastros}>
            <button
              type="button"
              className={
                cadastrosActive || cadastrosOpen ? styles.cadastrosToggleActive : styles.cadastrosToggle
              }
              aria-expanded={cadastrosOpen}
              aria-controls="nav-cadastros"
              title={sidebarCollapsed && !mobileNavOpen ? 'Cadastros' : undefined}
              onClick={() => setCadastrosOpen((open) => !open)}
            >
              <Icon name="folder" variant={cadastrosActive || cadastrosOpen ? 'duo' : 'linear'} size={24} />
              <span className={styles.linkLabel}>Cadastros</span>
              <Icon
                name="chevron"
                size={16}
                decorative
                className={[styles.cadastrosChevron, cadastrosOpen ? styles.cadastrosChevronOpen : ''].filter(Boolean).join(' ')}
              />
            </button>
            {cadastrosOpen ? (
              <div id="nav-cadastros" className={styles.cadastrosItems}>
                {CADASTROS_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) => (isActive ? styles.cadastrosLinkActive : styles.cadastrosLink)}
                    title={sidebarCollapsed && !mobileNavOpen ? item.label : undefined}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon name={item.icon} variant={isActive ? 'duo' : 'linear'} size={20} />
                        <span className={styles.linkLabel}>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>
          )}
          {chrome.menu ? (
            <div className={styles.consoleSection}>
              <p className={styles.consoleHeading} id="nav-console">
                Console
              </p>
              <div className={styles.consoleItems} role="group" aria-labelledby="nav-console">
                {CONSOLE_NAV.map((item) => (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    className={({ isActive }) =>
                      isActive ? styles.cadastrosLinkActive : styles.cadastrosLink
                    }
                    title={sidebarCollapsed && !mobileNavOpen ? item.label : item.purpose}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon name="console" variant={isActive ? 'duo' : 'linear'} size={20} />
                        <span className={styles.linkLabel}>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ) : null}
        </nav>
        <div className={styles.sidebarFoot}>
          {chrome.exit ? (
            <Link
              to="/"
              className={styles.settingsLink}
              title={sidebarCollapsed && !mobileNavOpen ? 'sair do console' : undefined}
            >
              <Icon name="logout" size={24} />
              <span className={styles.linkLabel}>sair do console</span>
            </Link>
          ) : null}
          {chrome.entry ? (
            <Link
              to="/console"
              className={styles.settingsLink}
              data-guard-ignore=""
              title={sidebarCollapsed && !mobileNavOpen ? 'console' : undefined}
            >
              <Icon name="console" size={24} />
              <span className={styles.linkLabel}>Console</span>
            </Link>
          ) : null}
          <NavLink
            to="/configuracoes"
            className={({ isActive }) => (isActive ? styles.settingsLinkActive : styles.settingsLink)}
            title={sidebarCollapsed && !mobileNavOpen ? 'Configurações' : undefined}
          >
            {({ isActive }) => (
              <>
                <Icon name="settings" variant={isActive ? 'duo' : 'linear'} size={24} />
                <span className={styles.linkLabel}>Configurações</span>
              </>
            )}
          </NavLink>
          <Link
            to="/novidades"
            className={styles.appVersion}
            data-app-version=""
            title={`Versão ${__APP_VERSION__}. Ver novidades`}
          >
            v{__APP_VERSION__}
          </Link>
        </div>
      </aside>

      <div className={styles.content} id="conora-shell-content">
        <header className={styles.appHeader}>
          {pathname !== '/' ? (
            <div id="conora-voice-header" className={styles.appHeaderVoice} />
          ) : null}
          <div className={styles.appHeaderUser} ref={profileMenuRef}>
            {exportOnly ? null : (
              <AlertsBell peerOpen={profileMenuOpen} onOpen={() => setProfileMenuOpen(false)} />
            )}
            <button
              type="button"
              className={styles.avatarBtn}
              aria-label="Enviar feedback"
              title="Feedback"
              onClick={() => {
                setFeedbackPath(pathname)
                setFeedbackOpen(true)
              }}
            >
              <Icon name="pen" size={20} />
            </button>
            <button
              type="button"
              className={styles.avatarBtn}
              aria-label="Menu do perfil"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              onClick={() =>
                setProfileMenuOpen((open) => {
                  const next = !open
                  if (!next) setThemesMenuOpen(false)
                  return next
                })
              }
            >
              <span className={styles.avatar} aria-hidden="true">
                {photoUrl ? (
                  <img className={styles.avatarImage} src={photoUrl} alt="" />
                ) : (
                  initialsFrom(displayName, email)
                )}
              </span>
            </button>
            <div className={styles.profileMeta}>
              <strong title={displayName}>{displayName}</strong>
              <span title={email}>{email}</span>
            </div>
            {profileMenuOpen ? (
              <div className={styles.profileMenu} role="menu" aria-label="Conta">
                <Link
                  to="/perfil"
                  className={styles.profileMenuItem}
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <Icon name="user" size={20} />
                  Perfil
                </Link>
                <div className={styles.themesItemWrap}>
                  <button
                    type="button"
                    className={styles.profileMenuItem}
                    role="menuitem"
                    aria-expanded={themesMenuOpen}
                    aria-haspopup="menu"
                    onClick={() => setThemesMenuOpen((open) => !open)}
                  >
                    <Icon name={theme === 'noite' || theme === 'contraste' ? 'moon' : 'sun'} size={20} />
                    Temas
                    <Icon
                      name="chevron"
                      size={16}
                      className={
                        themesMenuOpen ? `${styles.themesChevron} ${styles.themesChevronOpen}` : styles.themesChevron
                      }
                    />
                  </button>
                  {themesMenuOpen ? (
                    <div className={styles.themesMenuInline} role="menu" aria-label="Temas">
                      {ALL_THEMES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={theme === item.id}
                          className={theme === item.id ? styles.profileMenuItemActive : styles.profileMenuItem}
                          onClick={() => void applyTheme(item.id)}
                        >
                          <span className={styles.themeSwatch} data-theme-preview={item.id} aria-hidden />
                          <span className={styles.themeOptionText}>
                            <strong>{item.label}</strong>
                            <span>{item.climate}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <Link
                  to="/plano"
                  className={styles.profileMenuItem}
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <Icon name="card" size={20} />
                  Plano
                </Link>
                <Link
                  to="/ajuda"
                  className={styles.profileMenuItem}
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <Icon name="help" size={20} />
                  Central de ajuda
                </Link>
                <Link
                  to="/novidades"
                  className={styles.profileMenuItem}
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                >
                  <Icon name="list" size={20} />
                  Novidades
                </Link>
                {import.meta.env.DEV ? (
                  <Link
                    to="/onboarding?replay=1"
                    className={styles.profileMenuItem}
                    role="menuitem"
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <Icon name="goal" size={20} />
                    Onboarding
                  </Link>
                ) : null}
                <button
                  type="button"
                  className={styles.profileMenuItem}
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    void feedbackApi
                      .listMine()
                      .then((items) => {
                        if (items.length > 0) {
                          navigate('/feedbacks')
                          return
                        }
                        setFeedbackPath(pathname)
                        setFeedbackOpen(true)
                      })
                      .catch(() => {
                        setFeedbackPath(pathname)
                        setFeedbackOpen(true)
                      })
                  }}
                >
                  <Icon name="pen" size={20} />
                  Seus feedbacks
                </button>
                <button
                  type="button"
                  className={styles.profileMenuItemDanger}
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false)
                    void logout()
                  }}
                >
                  <Icon name="logout" size={20} />
                  Sair
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main className={styles.main} id="conteudo-principal">
          <PlanBanner />
          <Suspense
            fallback={
              <div aria-busy="true" aria-live="polite">
                <Skeleton height={140} />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav className={styles.bottomNav} aria-label="Atalhos">
        {chrome.menu ? null : (
          <>
        <NavLink to="/" end className={({ isActive }) => (isActive ? styles.bottomLinkActive : styles.bottomLink)}>
          {({ isActive }) => (
            <>
              <Icon name="home" variant={isActive ? 'duo' : 'linear'} size={24} />
              <span>Início</span>
            </>
          )}
        </NavLink>
        <NavLink to="/orcamento" className={({ isActive }) => (isActive ? styles.bottomLinkActive : styles.bottomLink)}>
          {({ isActive }) => (
            <>
              <Icon name="wallet" variant={isActive ? 'duo' : 'linear'} size={24} />
              <span>Orçamento</span>
            </>
          )}
        </NavLink>
        <NavLink
          to="/raio-x"
          className={({ isActive }) =>
            isActive
              ? `${styles.bottomLinkActive} ${styles.bottomLinkFeature} ${styles.bottomLinkFeatureActive}`
              : `${styles.bottomLink} ${styles.bottomLinkFeature}`
          }
        >
          {({ isActive }) => (
            <>
              <Icon name="budget" variant={isActive ? 'duo' : 'linear'} size={24} />
              <span>Raio-X</span>
            </>
          )}
        </NavLink>
        <NavLink to="/categorias" className={({ isActive }) => (isActive ? styles.bottomLinkActive : styles.bottomLink)}>
          {({ isActive }) => (
            <>
              <Icon name="folder" variant={isActive ? 'duo' : 'linear'} size={24} />
              <span>Categorias</span>
            </>
          )}
        </NavLink>
          </>
        )}
        <button
          type="button"
          className={mobileNavOpen ? styles.bottomLinkActive : styles.bottomLink}
          aria-label="Abrir menu"
          aria-controls="menu-lateral"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen(true)}
        >
          <Icon name="menu" variant={mobileNavOpen ? 'duo' : 'linear'} size={24} />
          <span>Menu</span>
        </button>
      </nav>
      {exportOnly ? null : <IanFloatingChat />}
      <FeedbackReplyListener />
      <FeedbackOverlay
        open={feedbackOpen}
        pathnameSnapshot={feedbackPath}
        onClose={() => {
          setFeedbackOpen(false)
          setFeedbackPath(undefined)
        }}
      />
    </div>
  )
}
