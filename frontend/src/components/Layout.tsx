import React, { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, BookOpen, UserPlus, CreditCard, Bell, LogOut, Shield, Check, AlertCircle } from 'lucide-react';

interface LayoutProps {
  user: any;
  onLogout: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}

export default function Layout({ user, onLogout }: LayoutProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const displayRole = user.role.charAt(0).toUpperCase() + user.role.slice(1);

  return (
    <div className="app-layout">
      {/* Sidebar Navigation */}
      <nav className="sidebar glass-nav">
        <div className="sidebar-logo">
          <BookOpen size={28} color="#6366f1" />
          <span>UniManage</span>
        </div>

        {/* User Card */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '1rem',
          background: 'rgba(255, 255, 255, 0.03)',
          borderRadius: '12px',
          border: '1px solid var(--border-color)',
          marginBottom: '1rem'
        }}>
          <div style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #6366f1, #10b981)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            fontWeight: 'bold',
            color: 'white',
            fontSize: '1.25rem'
          }}>
            {user.username.substring(0, 2).toUpperCase()}
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: 600, color: 'white', fontSize: '0.95rem' }}>{user.username}</div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.25rem',
              color: 'var(--text-secondary)',
              fontSize: '0.75rem',
              marginTop: '0.25rem'
            }}>
              <Shield size={12} color="#10b981" />
              <span>{displayRole}</span>
            </div>
          </div>
        </div>

        {/* Links */}
        <NavLink to="/" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} end>
          <LayoutDashboard size={20} />
          Dashboard
        </NavLink>

        {['admin', 'lecturer'].includes(user.role) && (
          <NavLink to="/students" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
            <Users size={20} />
            Students
          </NavLink>
        )}

        <NavLink to="/courses" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <BookOpen size={20} />
          Courses
        </NavLink>

        <NavLink to="/enrollments" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <UserPlus size={20} />
          Enrollments
        </NavLink>

        {['admin', 'student'].includes(user.role) && (
          <NavLink to="/billing" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
            <CreditCard size={20} />
            Billing
          </NavLink>
        )}

        <NavLink to="/notifications" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <Bell size={20} />
          Notifications
        </NavLink>

        <div style={{ flexGrow: 1 }} />

        <button
          onClick={onLogout}
          className="nav-link"
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            textAlign: 'left',
            width: '100%',
            color: '#ef4444',
            marginTop: 'auto'
          }}
        >
          <LogOut size={20} color="#ef4444" />
          Logout
        </button>
      </nav>

      {/* Main Content Area */}
      <main className="main-content">
        <Outlet context={{ showToast }} />
      </main>

      {/* Toast Notification Container */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            {t.type === 'success' ? (
              <Check size={20} color="#10b981" />
            ) : (
              <AlertCircle size={20} color="#ef4444" />
            )}
            <span className="toast-message">{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
