import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../ThemeContext';
import api from '../api';

// Sun icon for light mode
const SunIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
);

// Moon icon for dark mode
const MoonIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
  </svg>
);

// Heart icon
const HeartIcon = () => (
  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
);

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);

  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const role = user.role;

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      return;
    }
    api.get('/notifications/live').then(setNotifications).catch(() => {});
  }, [token, location.pathname]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const handleLogout = async () => {
    try {
      if (token) {
        await api.post('/auth/logout', {});
      }
    } catch {
      // Proceed with local logout even if token already expired
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      navigate('/login');
    }
  };

  const isActive = (path) => location.pathname === path;

  const navLinkClass = (path) =>
    `nav-link ${isActive(path) ? 'nav-link-active' : ''}`;

  return (
    <nav className="sticky top-0 z-50 glass-card border-b backdrop-blur-xl">
      <div className="w-full max-w-[98%] 2xl:max-w-[1700px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo / Brand */}
          <div className="flex items-center space-x-3">
            <Link to="/" className="flex items-center space-x-2.5 group">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:shadow-glow transition-all duration-300 group-hover:scale-105">
                <HeartIcon />
              </div>
              <div className="flex items-baseline space-x-1.5">
                <span className="text-lg font-extrabold tracking-tight text-gray-900 dark:text-white">
                  BloodNet
                </span>
                <span className="hidden sm:inline-block text-[10px] font-bold uppercase tracking-widest text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-500/15 px-1.5 py-0.5 rounded-md">
                  Emergency
                </span>
              </div>
            </Link>

            {/* Desktop nav links */}
            {token && (
              <div className="hidden md:flex ml-6 space-x-1">
                {(role === 'citizen' || role === 'admin') && (
                  <>
                    <Link to="/search" className={navLinkClass('/search')}>
                      <span className="flex items-center space-x-1.5">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        <span>Find Blood</span>
                      </span>
                    </Link>
                    <Link
                      to="/sos"
                      className={`nav-link flex items-center space-x-1.5 ${
                        isActive('/sos')
                          ? 'bg-primary-600 text-white dark:bg-primary-500 dark:text-white font-semibold'
                          : 'text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-500/15'
                      }`}
                    >
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-primary-500"></span>
                      </span>
                      <span>SOS Emergency</span>
                    </Link>
                    <Link to="/community" className={navLinkClass('/community')}>
                      <span className="flex items-center space-x-1.5">
                        <span>🤝</span>
                        <span>Donors & Camps</span>
                      </span>
                    </Link>
                  </>
                )}

                {(role === 'blood_bank' || role === 'admin') && (
                  <>
                    <Link to="/stock" className={navLinkClass('/stock')}>
                      <span className="flex items-center space-x-1.5">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        <span>Inventory & Stock</span>
                      </span>
                    </Link>
                    {role === 'blood_bank' && (
                      <Link to="/community" className={navLinkClass('/community')}>
                        <span className="flex items-center space-x-1.5">
                          <span>🤝</span>
                          <span>Donors & Camps</span>
                        </span>
                      </Link>
                    )}
                  </>
                )}

                {role === 'admin' && (
                  <Link to="/admin" className={navLinkClass('/admin')}>
                    <span className="flex items-center space-x-1.5">
                      <span>⚙️</span>
                      <span>Admin Oversight</span>
                    </span>
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Right section */}
          <div className="flex items-center space-x-3">
            {/* Notification Bell */}
            {token && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next && token) api.get('/notifications/live').then(setNotifications).catch(() => {});
                  }}
                  className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10 transition relative"
                  title="Live Emergency Notifications"
                >
                  <span className="text-base">🔔</span>
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600 animate-pulse"></span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 page-card rounded-2xl shadow-2xl border border-gray-200 dark:border-white/10 p-3 z-50 animate-fade-in">
                    <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-white/10 px-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-gray-900 dark:text-white">
                        Live Emergency Alerts
                      </span>
                      <span className="text-[10px] bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300 font-bold px-1.5 py-0.5 rounded-full">
                        {unreadCount > 0 ? `${unreadCount} Active` : 'Live'}
                      </span>
                    </div>

                    <div className="divide-y divide-gray-100 dark:divide-white/5 pt-1">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-2.5 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition cursor-pointer">
                          <div className="flex justify-between items-start gap-2">
                            <span className="text-xs font-bold text-gray-900 dark:text-white">{n.title}</span>
                            <span className="text-[10px] text-gray-400 whitespace-nowrap">{n.time}</span>
                          </div>
                          <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{n.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl transition-all duration-200 text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>

            {token ? (
              <div className="flex items-center space-x-3">
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-semibold text-gray-900 dark:text-white">
                    {role === 'blood_bank' && user.blood_bank_name ? user.blood_bank_name : (user.name || 'User')}
                  </div>
                  <span className={`badge ${
                    role === 'blood_bank' ? 'bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-400' :
                    role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-400' :
                    'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400'
                  }`}>
                    {role === 'blood_bank' ? 'Blood Bank' : role}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  className="px-3 py-2 rounded-xl text-sm font-medium transition-all duration-200
                    border border-gray-200 text-gray-700 hover:bg-gray-100 hover:border-gray-300
                    dark:border-white/10 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:border-white/20"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 shadow-md
                  bg-gradient-to-r from-primary-600 to-primary-500 text-white
                  hover:from-primary-700 hover:to-primary-600 hover:shadow-glow dark:hover:shadow-glow-dark"
              >
                Sign In
              </Link>
            )}

            {/* Mobile hamburger */}
            {token && (
              <button
                onClick={() => setMobileOpen(!mobileOpen)}
                className="md:hidden p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/10"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  {mobileOpen
                    ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                  }
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && token && (
          <div className="md:hidden pb-4 pt-2 space-y-1 animate-slide-up">
            {(role === 'citizen' || role === 'admin') && (
              <>
                <Link to="/search" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass('/search')}`}>Find Blood</Link>
                <Link to="/sos" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass('/sos')}`}>SOS Emergency</Link>
                <Link to="/community" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass('/community')}`}>Donors & Camps</Link>
              </>
            )}
            {(role === 'blood_bank' || role === 'admin') && (
              <>
                <Link to="/stock" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass('/stock')}`}>Inventory & Stock</Link>
                {role === 'blood_bank' && (
                  <Link to="/community" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass('/community')}`}>Donors & Camps</Link>
                )}
              </>
            )}
            {role === 'admin' && (
              <Link to="/admin" onClick={() => setMobileOpen(false)} className={`block ${navLinkClass('/admin')}`}>Admin Oversight</Link>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
