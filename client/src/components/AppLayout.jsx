import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Icon from './Icon';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getBreadcrumb(pathname) {
  if (pathname === '/') return 'Operations Dashboard';
  if (pathname === '/incidents') return 'Incidents';
  if (pathname === '/incidents/new') return 'Report Incident';
  if (pathname.startsWith('/incidents/')) return 'Incident Detail';
  return 'Workspace';
}

/**
 * Collapsible dark sidebar shell adapted from 21st.dev Dashboard Sidebar (id 14941)
 * styled with Google Material 3 Dark surfaces, Google Sans, and Material Symbols.
 */
export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  const searchParams = new URLSearchParams(location.search);
  const isIncidentsPath = location.pathname === '/incidents';
  const activeAssignee = searchParams.get('assignee');
  const activeSeverity = searchParams.get('severity');
  const activeStatus = searchParams.get('status');

  const isAllIncidentsActive =
    isIncidentsPath && !activeAssignee && !activeSeverity && !activeStatus;
  const isAssignedToMeActive = isIncidentsPath && activeAssignee === 'me';
  const isSev1Active = isIncidentsPath && activeSeverity === 'SEV1' && !activeStatus;
  const isOpenQueueActive = isIncidentsPath && activeStatus === 'OPEN' && !activeSeverity;
  const isInvestigatingActive =
    isIncidentsPath && activeStatus === 'INVESTIGATING' && !activeSeverity;

  const itemClass = (isActive) =>
    `group flex items-center gap-3 rounded-full px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
      isActive
        ? 'bg-[#8AB4F8]/15 text-[#8AB4F8]'
        : 'text-[#9AA0A6] hover:bg-[#282A2F] hover:text-[#E8EAED]'
    }`;

  const navLinkClass = ({ isActive }) => itemClass(isActive);

  const renderSidebarContent = (onNavigate) => (
    <div className="flex h-full w-[260px] flex-col bg-[#1B1C1F] p-3">
      {/* Brand header */}
      <div className="mb-4 flex items-center justify-between px-2 py-2">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8AB4F8]"
        >
          <img
            src="/pulse-logo.png"
            alt="Pulse"
            className="h-9 w-9 rounded-xl object-cover shadow-sm"
          />
          <div className="flex flex-col">
            <span className="text-[15px] font-semibold leading-tight text-[#E8EAED]">
              Pulse
            </span>
            <span className="text-[11px] text-[#9AA0A6]">Incident Console</span>
          </div>
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation"
            className="rounded-full p-1.5 text-[#9AA0A6] hover:bg-[#282A2F] hover:text-[#E8EAED] lg:hidden"
          >
            <Icon name="close" size={20} />
          </button>
        )}
      </div>

      {/* Primary CTA */}
      <Link
        to="/incidents/new"
        onClick={onNavigate}
        className="mb-5 flex items-center justify-center gap-2 rounded-full bg-[#8AB4F8] px-4 py-2.5 text-sm font-medium text-[#131314] transition hover:bg-[#AECBFA]"
      >
        <Icon name="add" size={19} weight={500} />
        Report Incident
      </Link>

      {/* Navigation groups */}
      <nav aria-label="Main navigation" className="flex-1 space-y-5 overflow-y-auto px-0.5">
        <div className="space-y-1">
          <p className="px-3.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#70757A]">
            Overview
          </p>
          <NavLink to="/" end onClick={onNavigate} className={navLinkClass}>
            {({ isActive }) => (
              <>
                <Icon name="space_dashboard" size={19} filled={isActive} />
                <span>Dashboard</span>
              </>
            )}
          </NavLink>
          <Link to="/incidents" onClick={onNavigate} className={itemClass(isAllIncidentsActive)}>
            <Icon name="bug_report" size={19} filled={isAllIncidentsActive} />
            <span>All Incidents</span>
          </Link>
          <Link
            to="/incidents?assignee=me"
            onClick={onNavigate}
            className={itemClass(isAssignedToMeActive)}
          >
            <Icon name="assignment_ind" size={19} filled={isAssignedToMeActive} />
            <span>Assigned to Me</span>
          </Link>
        </div>

        <div className="space-y-1">
          <p className="px-3.5 pb-1 text-[11px] font-medium uppercase tracking-wider text-[#70757A]">
            Quick Filters
          </p>
          <Link
            to="/incidents?severity=SEV1"
            onClick={onNavigate}
            className={itemClass(isSev1Active)}
          >
            <Icon name="emergency_home" size={19} filled={isSev1Active} className="text-[#F28B82]" />
            <span>Critical SEV1</span>
          </Link>
          <Link
            to="/incidents?status=OPEN"
            onClick={onNavigate}
            className={itemClass(isOpenQueueActive)}
          >
            <Icon name="radio_button_checked" size={19} filled={isOpenQueueActive} className="text-[#F6AEA9]" />
            <span>Open Queue</span>
          </Link>
          <Link
            to="/incidents?status=INVESTIGATING"
            onClick={onNavigate}
            className={itemClass(isInvestigatingActive)}
          >
            <Icon name="troubleshoot" size={19} filled={isInvestigatingActive} className="text-[#A8C7FA]" />
            <span>Investigating</span>
          </Link>
        </div>
      </nav>

      {/* Profile & Sign out footer */}
      <div className="mt-auto border-t border-[#303134] pt-3">
        <div className="mb-2 flex items-center gap-3 rounded-xl px-2.5 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#282A2F] text-xs font-semibold text-[#8AB4F8]">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#E8EAED]">{user?.name}</p>
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs text-[#9AA0A6]">{user?.email}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#24262A] px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-[#BDC1C6]">
            <Icon
              name={user?.role === 'admin' ? 'shield_person' : 'engineering'}
              size={13}
              className="text-[#8AB4F8]"
            />
            {user?.role}
          </span>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#9AA0A6] transition-colors hover:bg-[#282A2F] hover:text-[#E8EAED] disabled:opacity-50"
          >
            <Icon name="logout" size={16} />
            {loggingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#131314] text-[#E8EAED]">
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#303134] bg-[#1B1C1F] transition-[width] duration-300 ease-in-out lg:block ${
          sidebarOpen ? 'w-[260px]' : 'w-0 overflow-hidden border-r-0'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 h-full border-r border-[#303134] bg-[#1B1C1F] shadow-2xl">
            {renderSidebarContent(() => setMobileOpen(false))}
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-[#303134] bg-[#1B1C1F]/90 px-4 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-full p-2 text-[#9AA0A6] transition hover:bg-[#282A2F] hover:text-[#E8EAED] lg:hidden"
            >
              <Icon name="menu" size={20} />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              className="hidden rounded-full p-2 text-[#9AA0A6] transition hover:bg-[#282A2F] hover:text-[#E8EAED] lg:inline-flex"
            >
              <Icon name={sidebarOpen ? 'left_panel_close' : 'left_panel_open'} size={20} />
            </button>

            <div className="flex items-center gap-2 text-sm">
              <span className="text-[#9AA0A6]">Pulse</span>
              <Icon name="chevron_right" size={16} className="text-[#5F6368]" />
              <span className="font-medium text-[#E8EAED]">
                {getBreadcrumb(location.pathname)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/incidents"
              className="hidden items-center gap-1.5 rounded-full bg-[#24262A] px-3 py-1.5 text-xs font-medium text-[#BDC1C6] transition hover:bg-[#282A2F] hover:text-[#E8EAED] sm:inline-flex"
            >
              <Icon name="search" size={16} />
              Browse Incidents
            </Link>
            <Link
              to="/incidents/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1A73E8] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#1B66C9]"
            >
              <Icon name="add" size={16} />
              <span className="hidden sm:inline">New Incident</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
