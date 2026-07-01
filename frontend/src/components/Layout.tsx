import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, BookOpen, UserPlus, CreditCard, Bell, LogOut, Shield } from 'lucide-react';

interface LayoutProps {
  user: any;
  onLogout: () => void;
}

export default function Layout({ user, onLogout }: LayoutProps) {
  // Format role string for display
  const displayRole = user.role.charAt(0).toUpperCase() + user.role.slice(1);

  return (
    <div className="app-layout">
      <nav className="sidebar glass-nav">
        {/* Logo */}
        <div className="sidebar-logo">
          <BookOpen size={28} color="#6366f1" />
          <span>UniManage</span>
        </div>

        {/* User profile section */}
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

        {/* Navigation Links */}
        <NavLink to="/" className={({isActive}) => isActive ? "nav-link active" : "nav-link"} end>
          <LayoutDashboard size={20} />
          Dashboard
        </NavLink>

        {/* Admin/Lecturer Only: Student Directory */}
        {['admin', 'lecturer'].includes(user.role) && (
          <NavLink to="/students" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
            <Users size={20} />
            Students
          </NavLink>
        )}

        {/* Everyone: Courses (Catalog or Admin depending on role) */}
        <NavLink to="/courses" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <BookOpen size={20} />
          Courses
        </NavLink>

        {/* Everyone: Enrollments (Grading for Lecturer/Admin, My Enrollments for Student) */}
        <NavLink to="/enrollments" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <UserPlus size={20} />
          Enrollments
        </NavLink>

        {/* Admin/Student Only: Billing */}
        {['admin', 'student'].includes(user.role) && (
          <NavLink to="/billing" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
            <CreditCard size={20} />
            Billing
          </NavLink>
        )}

        {/* Everyone: Notifications */}
        <NavLink to="/notifications" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}>
          <Bell size={20} />
          Notifications
        </NavLink>

        {/* Spacer */}
        <div style={{ flexGrow: 1 }} />

        {/* Logout */}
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

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
