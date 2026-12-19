import { useEffect, useRef } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useGameActions } from '../hooks/useGameActions';

export function MainLayout() {
  const { backendStatus } = useSelector((state) => state.ui);
  const { checkHealth, restoreSession } = useGameActions();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    checkHealth();
    restoreSession();
  }, [checkHealth, restoreSession]);

  const navItems = [
    { to: '/', label: 'Home', end: true },
    { to: '/setup', label: 'Setup' },
    { to: '/play', label: 'Gameplay' },
    { to: '/insights', label: 'Algorithm Insights' },
    { to: '/results', label: 'Results' },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            CC
          </span>
          <span>Clockwork Courier</span>
        </NavLink>

        <nav className="nav-links" aria-label="Main Navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `nav-link${isActive ? ' active' : ''}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="status-pill" title="Backend API connectivity">
          <span
            className={`status-dot ${
              backendStatus === 'online'
                ? 'online'
                : backendStatus === 'offline'
                  ? 'offline'
                  : ''
            }`}
          />
          <span>
            API:{' '}
            {backendStatus === 'online'
              ? 'Connected'
              : backendStatus === 'offline'
                ? 'Offline (Demo)'
                : 'Checking'}
          </span>
        </div>
      </header>

      <main className="page-container">
        <Outlet />
      </main>
    </div>
  );
}
