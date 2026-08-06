import React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CalendarDays,
  FileText,
  HeartPulse,
  LogOut,
  MessageCircle,
  Shield,
  Stethoscope,
  UserRound,
  Video,
} from 'lucide-react';
import { useAuth } from './state/AuthContext.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Profiles from './pages/Profiles.jsx';
import Doctors from './pages/Doctors.jsx';
import Appointments from './pages/Appointments.jsx';
import Reports from './pages/Reports.jsx';
import Notifications from './pages/Notifications.jsx';
import Chat from './pages/Chat.jsx';
import Meetings from './pages/Meetings.jsx';
import Reviews from './pages/Reviews.jsx';
import IncomingCall from './components/IncomingCall.jsx';
import { notificationApi } from './services/api.js';
import { useLanguage } from './i18n/LanguageContext.jsx';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/auth" replace />;
}

function Shell() {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const loadUnreadNotifications = useCallback(async () => {
    try {
      const notifications = await notificationApi.list();
      setUnreadNotifications((notifications || []).filter((item) => !item.is_read).length);
    } catch {
      setUnreadNotifications(0);
    }
  }, []);

  useEffect(() => {
    loadUnreadNotifications();
    const interval = window.setInterval(loadUnreadNotifications, 30000);
    window.addEventListener('focus', loadUnreadNotifications);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', loadUnreadNotifications);
    };
  }, [loadUnreadNotifications]);

  const links = [
    { to: '/', label: t('Dashboard'), icon: Activity },
    { to: '/profile', label: t('Profile'), icon: UserRound },
    { to: '/doctors', label: t('Doctors'), icon: Stethoscope },
    { to: '/appointments', label: t('Appointments'), icon: CalendarDays },
    { to: '/reports', label: t('Reports'), icon: FileText },
    { to: '/notifications', label: t('Notifications'), icon: Bell },
    { to: '/chat', label: t('Chat'), icon: MessageCircle },
    { to: '/meetings', label: t('Meetings'), icon: Video },
    { to: '/reviews', label: t('Reviews'), icon: HeartPulse },
  ];

  const changeLanguage = (nextLanguage) => {
    if (nextLanguage === language) return;
    setLanguage(nextLanguage);
    window.setTimeout(() => window.location.reload(), 0);
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Shield size={30} />
          <div>
            <strong>HealthNet</strong>
            <span>{t('Care operations')}</span>
          </div>
        </div>

        <nav>
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className="nav-link">
                <Icon size={18} />
                <span>{item.label}</span>
                {item.to === '/notifications' && unreadNotifications > 0 && (
                  <strong className="nav-badge" aria-label={`${unreadNotifications} unread notifications`}>
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </strong>
                )}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      <main className="main">
        <IncomingCall navigate={navigate} />
        <header className="topbar">
          <div>
            <span className="eyebrow">{user?.role || 'USER'}</span>
            <h1>{user?.name || user?.email || t('Healthcare Platform')}</h1>
          </div>
          <div className="language-switch" aria-label="Language selector">
            <button className={language === 'en' ? 'active' : ''} type="button" onClick={() => changeLanguage('en')}>
              EN
            </button>
            <button className={language === 'hi' ? 'active' : ''} type="button" onClick={() => changeLanguage('hi')}>
              हिंदी
            </button>
          </div>
          <button
            className="icon-button"
            title={t('Logout')}
            onClick={() => {
              logout();
              navigate('/auth');
            }}
          >
            <LogOut size={19} />
          </button>
        </header>

        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profile" element={<Profiles />} />
          <Route path="/doctors" element={<Doctors />} />
          <Route path="/appointments" element={<Appointments />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/notifications" element={<Notifications onNotificationsChanged={loadUnreadNotifications} />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/meetings" element={<Meetings />} />
          <Route path="/reviews" element={<Reviews />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const { isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route path="/auth" element={isAuthenticated ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <Shell />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
