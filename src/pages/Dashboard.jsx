import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarDays, FileText, MessageCircle, Siren, Video } from 'lucide-react';
import { useAuth } from '../state/AuthContext.jsx';
import { analyticsApi, appointmentApi, notificationApi, reportApi } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';

export default function Dashboard() {
  const { user } = useAuth();
  const { data } = useAsync(async () => {
    const [appointments, notifications, reports, alerts] = await Promise.allSettled([
      appointmentApi.list(),
      notificationApi.list(),
      reportApi.list(),
      analyticsApi.alerts(),
    ]);

    return {
      appointments: appointments.value || [],
      notifications: notifications.value || [],
      reports: reports.value || [],
      alerts: alerts.value || [],
    };
  }, []);

  const stats = [
    { label: 'Appointments', value: data?.appointments?.length || 0, icon: CalendarDays },
    { label: 'Reports', value: data?.reports?.length || 0, icon: FileText },
    { label: 'Unread alerts', value: data?.notifications?.filter((n) => !n.is_read).length || 0, icon: Bell },
    { label: 'Outbreak signals', value: data?.alerts?.length || 0, icon: Siren },
  ];

  const actions = [
    { to: '/appointments', label: 'Book or manage appointments', icon: CalendarDays },
    { to: '/reports', label: 'Submit symptom report', icon: FileText },
    { to: '/chat', label: 'Open secure chat', icon: MessageCircle },
    { to: '/meetings', label: 'Join video meeting', icon: Video },
  ];

  return (
    <section className="page-grid">
      <div className="section-title">
        <span className="eyebrow">Overview</span>
        <h2>{user?.role === 'ADMIN' ? 'System activity' : 'Care workspace'}</h2>
      </div>

      <div className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <article className="stat" key={stat.label}>
              <Icon size={22} />
              <strong>{stat.value}</strong>
              <span>{stat.label}</span>
            </article>
          );
        })}
      </div>

      <div className="action-grid">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link className="action-row" to={action.to} key={action.to}>
              <Icon size={20} />
              <span>{action.label}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
