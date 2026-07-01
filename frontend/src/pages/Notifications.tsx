import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import { Bell, Check, Eye, AlertCircle } from 'lucide-react';

interface NotificationsProps {
  user: any;
}

export default function Notifications({ user }: NotificationsProps) {
  const { showToast } = useOutletContext<any>();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchNotifications = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/notifications');
      setNotifications(res.data);
    } catch (err: any) {
      console.error('Error fetching notifications:', err);
      setError('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleMarkAsRead = async (id: number) => {
    try {
      await axios.put(`/api/notifications/${id}/read`);
      showToast('Notification marked as read.', 'success');
      fetchNotifications();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update notification');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await axios.put('/api/notifications/read-all');
      showToast('All notifications marked as read.', 'success');
      fetchNotifications();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update notifications');
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h1>Notification Center</h1>
            {unreadCount > 0 && (
              <span style={{ 
                background: '#ef4444', 
                color: 'white', 
                fontSize: '0.75rem', 
                fontWeight: 'bold', 
                padding: '0.2rem 0.5rem', 
                borderRadius: '12px' 
              }}>
                {unreadCount} New
              </span>
            )}
          </div>
          <p style={{ marginTop: '-1rem' }}>Stay updated with course alerts, grading releases, and billing statements</p>
        </div>
        {unreadCount > 0 && (
          <button 
            onClick={handleMarkAllRead}
            style={{ 
              background: 'rgba(255, 255, 255, 0.05)', 
              color: 'white', 
              border: '1px solid var(--border-color)', 
              padding: '0.5rem 1rem', 
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.875rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.25rem'
            }}
          >
            <Check size={16} />
            Mark all read
          </button>
        )}
      </div>

      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          padding: '1rem',
          borderRadius: '8px',
          color: '#fca5a5',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {loading && notifications.length === 0 ? (
          <p>Loading alerts logs...</p>
        ) : (
          notifications.map((notif) => (
            <div 
              key={notif.id} 
              className="glass-panel" 
              style={{ 
                display: 'flex', 
                justifyContent: 'space-between', 
                alignItems: 'center', 
                padding: '1.25rem 1.5rem',
                borderLeft: notif.is_read ? '1px solid var(--border-color)' : '4px solid var(--primary-color)',
                background: notif.is_read ? 'rgba(30, 41, 59, 0.4)' : 'var(--card-bg)'
              }}
            >
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', flex: 1, marginRight: '1rem' }}>
                <div style={{ 
                  padding: '0.5rem', 
                  borderRadius: '8px', 
                  background: notif.is_read ? 'rgba(255,255,255,0.03)' : 'rgba(99, 102, 241, 0.15)',
                  color: notif.is_read ? 'var(--text-secondary)' : '#6366f1',
                  marginTop: '0.15rem'
                }}>
                  <Bell size={18} />
                </div>
                <div>
                  <p style={{ color: notif.is_read ? 'var(--text-secondary)' : 'white', fontWeight: notif.is_read ? 400 : 500 }}>
                    {notif.message}
                  </p>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'block' }}>
                    {new Date(notif.created_at).toLocaleString()}
                  </span>
                </div>
              </div>

              {!notif.is_read && (
                <button 
                  onClick={() => handleMarkAsRead(notif.id)}
                  style={{
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid var(--border-color)',
                    color: 'white',
                    padding: '0.35rem 0.65rem',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.25rem'
                  }}
                  title="Mark as Read"
                >
                  <Eye size={12} />
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}

        {notifications.length === 0 && (
          <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem 2rem', color: 'var(--text-secondary)' }}>
            <Bell size={36} style={{ display: 'block', margin: '0 auto 1rem', color: 'var(--text-secondary)' }} />
            <p>You have no notifications at this time.</p>
          </div>
        )}
      </div>
    </div>
  );
}
