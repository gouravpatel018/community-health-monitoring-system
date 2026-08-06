import React from 'react';
import { useEffect, useRef } from 'react';
import { CheckCheck } from 'lucide-react';
import DataCard from '../components/DataCard.jsx';
import { EmptyBlock, ErrorBlock, LoadingBlock } from '../components/AsyncState.jsx';
import { notificationApi } from '../services/api.js';
import { useAsync } from '../hooks/useAsync.js';

export default function Notifications({ onNotificationsChanged }) {
  const { data, loading, error, reload } = useAsync(notificationApi.list, []);
  const markedVisibleBatchRef = useRef(false);

  useEffect(() => {
    if (loading || markedVisibleBatchRef.current) return;
    const hasUnread = (data || []).some((item) => !item.is_read);
    if (!hasUnread) return;

    markedVisibleBatchRef.current = true;
    notificationApi
      .markAllRead()
      .then(() => {
        onNotificationsChanged?.();
        reload();
      })
      .catch(() => {
        markedVisibleBatchRef.current = false;
      });
  }, [data, loading, onNotificationsChanged, reload]);

  const markRead = async (id) => {
    await notificationApi.markRead(id);
    reload();
    onNotificationsChanged?.();
  };

  return (
    <section className="page-grid">
      <div className="section-title">
        <span className="eyebrow">Inbox</span>
        <h2>Notifications</h2>
      </div>
      <ErrorBlock error={error} />
      {loading ? (
        <LoadingBlock />
      ) : data?.length ? (
        <div className="card-grid">
          {data.map((item) => (
            <DataCard
              key={item.id}
              title={item.type || 'Notification'}
              meta={`${item.is_read ? 'Read' : 'Unread'} | ${item.created_at ? new Date(item.created_at).toLocaleString() : ''}`}
              actions={
                !item.is_read && (
                  <button className="icon-button" title="Mark read" onClick={() => markRead(item.id)}>
                    <CheckCheck size={18} />
                  </button>
                )
              }
            >
              <p>{item.content}</p>
            </DataCard>
          ))}
        </div>
      ) : (
        <EmptyBlock label="No notifications" />
      )}
    </section>
  );
}
