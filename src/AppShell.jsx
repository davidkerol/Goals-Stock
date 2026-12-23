// AppShell.jsx
import { Navigate, Outlet, NavLink, useLocation } from 'react-router-dom'
import { useState , useEffect} from 'react'
import { useAuth } from './contexts/auth'
import { useBatches } from './hooks/useBatches'
import { useVenueSettings } from './hooks/useVenueSettings'
import { getExpiryStatus } from './lib/expiryStatus'

export default function AppShell() {
  const { user, venueId, loading, logout } = useAuth()
  const location = useLocation()
  const { flatBatches } = useBatches()
  const { settings } = useVenueSettings()
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme]       = useState(() => localStorage.getItem('gs-theme') || 'dark')
  useEffect(() => {
    document.documentElement.className = theme === 'light' ? 'light' : ''
  }, [theme])

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  
  if (!venueId) {
    return (
      <div className="app-loading" style={{ flexDirection: 'column', gap: 12, textAlign: 'center', padding: 24 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem' }}>
          No venue assigned yet
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-3)', maxWidth: 360 }}>
          Your account isn't linked to a venue. Contact your administrator to get set up.
        </div>
        <button className="btn btn-ghost btn-sm" onClick={logout}>Logout</button>
      </div>
    )
  }
  
  // Live badge counts from real Firestore data
  const lowStockCount = new Set(
    flatBatches
      .filter(b => b.status === 'active' && b.isLowStock)
      .map(b => b.productId)
  ).size

  const criticalCount = flatBatches.filter(b =>
    b.status === 'active' && getExpiryStatus(b.daysLeft) === 'critical'
  ).length

  const alertCount = flatBatches.filter(b =>
    b.status === 'active' && ['critical', 'warning'].includes(getExpiryStatus(b.daysLeft))
  ).length + lowStockCount

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.className = next === 'light' ? 'light' : ''
    localStorage.setItem('gs-theme', next)
  }

  const initials = (user?.displayName || user?.email || 'U')
    .split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)

  const close = () => setMenuOpen(false)

  return (
    <div className="app-shell">
      {/* ── Mobile top bar ── */}
      <div className="mob-header">
        <button className="mob-menu-btn" onClick={() => setMenuOpen(true)} aria-label="Menu">
          ☰
        </button>
        <div className="mob-logo">
          <div className="mob-logo-icon">🍺</div>
          {settings.displayTitle || 'GoalsStock'}
        </div>
        <div style={{ width: 36 }} />
      </div>

      {/* ── Mobile overlay ── */}
      <div className={`mob-overlay${menuOpen ? ' open' : ''}`} onClick={close} />

      {/* ── Sidebar ── */}
      <aside className={`sidebar${menuOpen ? ' open' : ''}`}>
        <div className="sidebar-logo">
          <div className="logo-lockup">
            <div className="logo-icon-wrap">🍺</div>
            <div className="logo-text-wrap">
              <div className="logo-name">{settings.displayTitle || 'GoalsStock'}</div>
              <div className="logo-tag">{settings.venueName || 'Expiry Tracker'}</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-label">Navigation</div>

          <NavLink
            to="/" end
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={close}
          >
            <span className="nav-icon">📊</span>
            Dashboard
            {criticalCount > 0 && <span className="nav-badge">{criticalCount}</span>}
          </NavLink>

          <NavLink
            to="/summary"
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={close}
          >
            <span className="nav-icon">📋</span>
            Summary
            {alertCount > 0 && <span className="nav-badge">{alertCount}</span>}
          </NavLink>

          <NavLink
            to="/add"
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={close}
          >
            <span className="nav-icon">➕</span>
            Add Product
          </NavLink>

          <NavLink
            to="/products"
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={close}
          >
            <span className="nav-icon">🏷️</span>
            Products
          </NavLink>

          <NavLink
            to="/alerts"
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={close}
          >
            <span className="nav-icon">🔔</span>
            Alerts
            {alertCount > 0 && <span className="nav-badge">{alertCount}</span>}
          </NavLink>

          <NavLink
            to="/settings"
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            onClick={close}
          >
            <span className="nav-icon">⚙️</span>
            Settings
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <button className="theme-btn" onClick={toggleTheme}>
            {theme === 'dark' ? '☀️  Light mode' : '🌙  Dark mode'}
          </button>

          <div className="user-chip">
            <div className="avatar">{initials}</div>
            <div className="user-details">
              <div className="user-name">{user?.displayName || 'Staff'}</div>
              <div className="user-email">{user?.email}</div>
            </div>
          </div>

          <button className="logout-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <main className="page-body">
        <Outlet />
      </main>
    </div>
  )
}
