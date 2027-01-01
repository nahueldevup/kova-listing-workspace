import { Link, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCreateDraftPublication } from '../features/publications/useCreateDraftPublication'
import { useTheme } from '../lib/theme'
import {
  IconChevronLeft,
  IconChevronRight,
  IconDashboard,
  IconLogo,
  IconMenu,
  IconMoon,
  IconPlus,
  IconShieldCheck,
  IconSliders,
  IconSun,
  IconX,
} from './icons'

const RAIL_STORAGE_KEY = 'kova.sidebar.rail.v1'
const COMPACT_QUERY = '(max-width: 1023px)'

function readRailCollapsed() {
  try {
    return window.localStorage.getItem(RAIL_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function writeRailCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(RAIL_STORAGE_KEY, collapsed ? '1' : '0')
  } catch {
    // Sin almacenamiento disponible: el estado sigue vivo durante la sesión.
  }
}

function pageLabelForPath(pathname: string) {
  if (pathname.startsWith('/catalogo')) return 'Catálogo'
  if (pathname.startsWith('/vendedores')) return 'Vendedores'
  if (pathname.startsWith('/imagenes')) return 'Biblioteca de imágenes'
  if (pathname.startsWith('/stock')) return 'Stock confirmado'
  if (pathname.startsWith('/bitacora')) return 'Bitácora'
  if (pathname.startsWith('/configuracion')) return 'Configuración'
  if (pathname.startsWith('/publicaciones/')) return 'Editor'
  return 'Publicaciones'
}

function isMacPlatform() {
  if (typeof navigator === 'undefined') return false
  return /(Mac|iPhone|iPod|iPad)/i.test(navigator.platform || navigator.userAgent || '')
}

type RailTooltip = {
  label: string
  meta?: string
  top: number
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const createDraft = useCreateDraftPublication()
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const themeLabel = isDark ? 'Modo claro' : 'Modo oscuro'
  const [compact, setCompact] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia(COMPACT_QUERY).matches
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [railCollapsed, setRailCollapsed] = useState(readRailCollapsed)
  const [tooltip, setTooltip] = useState<RailTooltip | null>(null)
  const sidebarRef = useRef<HTMLElement>(null)
  const drawerTriggerRef = useRef<HTMLButtonElement>(null)
  const isRail = !compact && railCollapsed

  const isPublicationsActive =
    pathname === '/' || pathname === '/publicaciones' || pathname.startsWith('/publicaciones/')
  const isConfigActive = pathname === '/configuracion' || pathname.startsWith('/configuracion/')

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(COMPACT_QUERY)
    const update = () => {
      setCompact(query.matches)
      if (!query.matches) setMobileOpen(false)
    }
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: pathname es la señal de cambio de ruta.
  useEffect(() => {
    setMobileOpen(false)
    setTooltip(null)
  }, [pathname])

  useEffect(() => {
    if (!isRail) setTooltip(null)
  }, [isRail])

  const closeDrawer = useCallback((restoreFocus = false) => {
    setMobileOpen(false)
    if (restoreFocus) {
      window.requestAnimationFrame(() => drawerTriggerRef.current?.focus({ preventScroll: true }))
    }
  }, [])

  useEffect(() => {
    if (!compact || !mobileOpen) return
    const frame = window.requestAnimationFrame(() => {
      const target = sidebarRef.current?.querySelector<HTMLElement>(
        '[data-status="active"], .sidebar-drawer-close',
      )
      target?.focus({ preventScroll: true })
    })
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      closeDrawer(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [compact, mobileOpen, closeDrawer])

  const toggleSidebar = useCallback(() => {
    setTooltip(null)
    if (compact) {
      setMobileOpen((current) => !current)
      return
    }
    setRailCollapsed((current) => {
      const next = !current
      writeRailCollapsed(next)
      return next
    })
  }, [compact])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.shiftKey || !(event.ctrlKey || event.metaKey)) return
      if (event.key.toLowerCase() !== 'b') return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      event.preventDefault()
      toggleSidebar()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleSidebar])

  const hideTooltip = useCallback(() => setTooltip(null), [])

  const showTooltip = useCallback(
    (element: HTMLElement, label: string, meta?: string) => {
      if (!isRail) return
      const rect = element.getBoundingClientRect()
      setTooltip({
        label,
        meta,
        top: Math.max(24, Math.min(window.innerHeight - 24, rect.top + rect.height / 2)),
      })
    },
    [isRail],
  )

  const shortcutLabel = isMacPlatform() ? '⌘B' : 'Ctrl+B'
  const toggleLabel = railCollapsed ? 'Expandir navegación' : 'Contraer navegación'
  const sidebarHidden = compact && !mobileOpen
  const className = [
    'app-shell',
    isRail ? 'app-shell-rail' : '',
    compact && mobileOpen ? 'app-shell-drawer-open' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={className}>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg"
      >
        Saltar al contenido
      </a>

      <header className="mobile-topbar">
        <button
          ref={drawerTriggerRef}
          type="button"
          className="mobile-topbar-trigger"
          aria-label="Abrir navegación"
          aria-expanded={mobileOpen}
          aria-controls="app-sidebar"
          onClick={() => setMobileOpen(true)}
        >
          <IconMenu className="size-[18px]" />
        </button>
        <span className="mobile-topbar-mark" aria-hidden="true">
          <IconLogo className="size-4" />
        </span>
        <span className="mobile-topbar-title">{pageLabelForPath(pathname)}</span>
        <button
          type="button"
          className="mobile-topbar-trigger"
          aria-label={`Activar ${themeLabel.toLowerCase()}`}
          aria-pressed={isDark}
          title={themeLabel}
          onClick={toggleTheme}
        >
          {isDark ? <IconSun className="size-[17px]" /> : <IconMoon className="size-[17px]" />}
        </button>
      </header>

      {compact && mobileOpen ? (
        <div className="sidebar-backdrop" aria-hidden="true" onClick={() => closeDrawer(true)} />
      ) : null}

      <aside
        id="app-sidebar"
        ref={sidebarRef}
        className="app-sidebar"
        aria-hidden={sidebarHidden ? true : undefined}
        inert={sidebarHidden ? true : undefined}
      >
        <div className="sidebar-header">
          <Link to="/" className="sidebar-brand" onClick={() => closeDrawer()}>
            <span className="sidebar-brand-mark" aria-hidden="true">
              <IconLogo className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col sidebar-label">
              <span className="sidebar-brand-text">
                kova<span className="brand-dot">.</span>
              </span>
              <span className="truncate text-[10.5px] font-medium text-muted">MANAGER</span>
            </span>
          </Link>
          <button
            type="button"
            className="sidebar-drawer-close"
            aria-label="Cerrar navegación"
            onClick={() => closeDrawer(true)}
          >
            <IconX className="size-4" />
          </button>
        </div>

        <div className="workspace-card">
          <span className="workspace-initial">K</span>
          <span>
            <strong>Mi espacio de trabajo</strong>
            <small>Estudio comercial</small>
          </span>
        </div>
        <nav aria-label="Navegación principal" className="sidebar-nav">
          <p className="nav-caption sidebar-label">ESPACIO DE TRABAJO</p>
          <Link
            to="/"
            activeOptions={{ exact: true }}
            data-status={isPublicationsActive ? 'active' : undefined}
            onClick={() => {
              setMobileOpen(false)
              setTooltip(null)
            }}
            onMouseEnter={(event) => showTooltip(event.currentTarget, 'Publicaciones')}
            onMouseLeave={hideTooltip}
            onFocus={(event) => showTooltip(event.currentTarget, 'Publicaciones')}
            onBlur={hideTooltip}
            className="sidebar-nav-item"
          >
            <IconDashboard className="sidebar-nav-icon" />
            <span className="sidebar-label">Publicaciones</span>
          </Link>

          <button
            type="button"
            disabled={createDraft.isPending}
            onClick={() => {
              setMobileOpen(false)
              setTooltip(null)
              void createDraft.mutateAsync().catch(() => undefined)
            }}
            onMouseEnter={(event) => showTooltip(event.currentTarget, 'Nueva publicación')}
            onMouseLeave={hideTooltip}
            onFocus={(event) => showTooltip(event.currentTarget, 'Nueva publicación')}
            onBlur={hideTooltip}
            className="sidebar-nav-item cursor-pointer font-medium text-muted hover:text-foreground disabled:opacity-60"
          >
            <IconPlus className="sidebar-nav-icon" />
            <span className="sidebar-label">
              {createDraft.isPending ? 'Creando…' : 'Nueva publicación'}
            </span>
          </button>

          <div className="my-2 border-t border-border/70" />

          <Link
            to="/configuracion"
            data-status={isConfigActive ? 'active' : undefined}
            onClick={() => {
              setMobileOpen(false)
              setTooltip(null)
            }}
            onMouseEnter={(event) => showTooltip(event.currentTarget, 'Configuración')}
            onMouseLeave={hideTooltip}
            onFocus={(event) => showTooltip(event.currentTarget, 'Configuración')}
            onBlur={hideTooltip}
            className="sidebar-nav-item"
          >
            <IconSliders className="sidebar-nav-icon" />
            <span className="sidebar-label">Configuración</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="sidebar-nav-item mb-2 cursor-pointer text-muted hover:text-foreground"
            aria-label={`Activar ${themeLabel.toLowerCase()}`}
            aria-pressed={isDark}
            onClick={() => {
              setTooltip(null)
              toggleTheme()
            }}
            onMouseEnter={(event) => showTooltip(event.currentTarget, themeLabel)}
            onMouseLeave={hideTooltip}
            onFocus={(event) => showTooltip(event.currentTarget, themeLabel)}
            onBlur={hideTooltip}
          >
            {isDark ? (
              <IconSun className="sidebar-nav-icon" />
            ) : (
              <IconMoon className="sidebar-nav-icon" />
            )}
            <span className="sidebar-label">{themeLabel}</span>
          </button>

          <div
            className="sidebar-note"
            title={
              isRail
                ? 'Publicación manual asistida: Kova no publica ni envía nada automáticamente.'
                : undefined
            }
          >
            <IconShieldCheck className="sidebar-note-icon" />
            <div className="sidebar-note-text">
              <p className="sidebar-note-title">Publicación manual asistida</p>
              <p className="sidebar-note-copy">
                Kova no publica ni envía nada automáticamente. Todo cambio queda auditado.
              </p>
            </div>
          </div>
        </div>
      </aside>

      {!compact ? (
        <button
          type="button"
          className="sidebar-toggle-floating"
          aria-label={`${toggleLabel} (${shortcutLabel})`}
          aria-pressed={railCollapsed}
          title={`${toggleLabel} (${shortcutLabel})`}
          onClick={toggleSidebar}
          onMouseEnter={(event) => showTooltip(event.currentTarget, toggleLabel, shortcutLabel)}
          onMouseLeave={hideTooltip}
          onFocus={(event) => showTooltip(event.currentTarget, toggleLabel, shortcutLabel)}
          onBlur={hideTooltip}
        >
          {railCollapsed ? (
            <IconChevronRight className="size-3.5" />
          ) : (
            <IconChevronLeft className="size-3.5" />
          )}
        </button>
      ) : null}

      {tooltip && isRail ? (
        <div className="nav-tooltip" role="tooltip" style={{ top: tooltip.top }}>
          <span className="nav-tooltip-label">{tooltip.label}</span>
          {tooltip.meta ? <span className="nav-tooltip-meta">{tooltip.meta}</span> : null}
        </div>
      ) : null}

      <div className="app-workspace flex min-h-screen min-w-0 flex-col">
        <div className="workspace-topbar">
          <div className="workspace-breadcrumb">
            <span>Mi espacio</span>
            <IconChevronRight className="size-3" />
            <strong>{pageLabelForPath(pathname)}</strong>
          </div>
          <span className="studio-label">
            <IconShieldCheck className="size-3.5" /> Control humano, siempre
          </span>
        </div>
        <main
          id="contenido"
          className="workspace-main mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
          <footer className="workspace-footer">
            <span>Kova Manager · Tu trabajo, en orden.</span>
            <span>Prepará acá. Publicá donde quieras.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
