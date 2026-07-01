import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Users, BookOpen, CreditCard, Award, Bell, Activity } from 'lucide-react';

interface DashboardProps {
  user: any;
}

export default function Dashboard({ user }: DashboardProps) {
  const [stats, setStats] = useState<any>({
    totalStudents: 0,
    totalCourses: 0,
    pendingInvoices: 0,
    totalEnrollments: 0,
    gradeAverage: 'N/A'
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboardData = async () => {
      setLoading(true);
      setError('');
      try {
        if (user.role === 'admin') {
          const [studentsRes, coursesRes, billingRes] = await Promise.all([
            axios.get('/api/students'),
            axios.get('/api/courses'),
            axios.get('/api/billing')
          ]);

          const unpaidCount = billingRes.data.filter((b: any) => b.status === 'unpaid').length;

          setStats({
            totalStudents: studentsRes.data.length,
            totalCourses: coursesRes.data.length,
            pendingInvoices: unpaidCount,
            totalEnrollments: billingRes.data.length // fallback to show general metrics
          });
        } else if (user.role === 'lecturer') {
          const [coursesRes, enrollmentsRes] = await Promise.all([
            axios.get('/api/courses'),
            axios.get('/api/enrollments')
          ]);

          const myCourses = coursesRes.data.filter((c: any) => c.lecturer_id === user.lecturer_id);
          const myEnrollments = enrollmentsRes.data.filter((e: any) => e.lecturer_id === user.lecturer_id);
          const pendingGradesCount = myEnrollments.filter((e: any) => e.status === 'enrolled' && !e.grade).length;

          setStats({
            totalCourses: myCourses.length,
            totalStudents: new Set(myEnrollments.map((e: any) => e.student_id)).size,
            pendingInvoices: pendingGradesCount, // re-use this slot for pending grades
            totalEnrollments: myEnrollments.length
          });
        } else if (user.role === 'student') {
          const [enrollmentsRes, billingRes] = await Promise.all([
            axios.get('/api/enrollments'),
            axios.get('/api/billing')
          ]);

          const activeCount = enrollmentsRes.data.filter((e: any) => e.status === 'enrolled').length;
          const completedCount = enrollmentsRes.data.filter((e: any) => e.status === 'completed');
          const unpaidCount = billingRes.data.filter((b: any) => b.status === 'unpaid').length;

          // Simple GPA simulation
          let gpa = 'N/A';
          if (completedCount.length > 0) {
            const gradesMap: any = { 'A': 4, 'B': 3, 'C': 2, 'D': 1, 'F': 0 };
            let totalPoints = 0;
            let gradedCount = 0;
            completedCount.forEach((e: any) => {
              if (e.grade && gradesMap[e.grade] !== undefined) {
                totalPoints += gradesMap[e.grade];
                gradedCount++;
              }
            });
            if (gradedCount > 0) {
              gpa = (totalPoints / gradedCount).toFixed(2);
            }
          }

          setStats({
            totalEnrollments: enrollmentsRes.data.length,
            totalStudents: activeCount, // re-use for active courses
            pendingInvoices: unpaidCount,
            gradeAverage: gpa
          });
        }
      } catch (err: any) {
        console.error('Error fetching dashboard stats', err);
        setError('Failed to fetch some dashboard metrics. Make sure all backend services are running.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [user]);

  const displayRole = user.role.charAt(0).toUpperCase() + user.role.slice(1);

  if (loading) {
    return (
      <div className="page-container">
        <h1>Welcome, {user.username}</h1>
        <p>Loading dashboard metrics...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1>Dashboard</h1>
          <p style={{ marginTop: '-1rem' }}>Welcome back, {user.username} ({displayRole})</p>
        </div>
        <div style={{
          background: 'rgba(255,255,255,0.05)',
          padding: '0.5rem 1rem',
          borderRadius: '8px',
          border: '1px solid var(--border-color)',
          fontSize: '0.875rem',
          color: 'var(--text-secondary)'
        }}>
          Term: Fall 2026
        </div>
      </div>

      {error && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          padding: '1rem',
          borderRadius: '8px',
          color: '#fca5a5',
          marginBottom: '1.5rem',
          fontSize: '0.875rem'
        }}>
          {error}
        </div>
      )}

      {/* Grid displays different metrics depending on role */}
      {user.role === 'admin' && (
        <div className="dashboard-grid">
          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Total Enrolled Students</span>
              <Users size={20} color="#6366f1" />
            </div>
            <span className="stat-value">{stats.totalStudents}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Active Courses</span>
              <BookOpen size={20} color="#10b981" />
            </div>
            <span className="stat-value">{stats.totalCourses}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Pending Invoices</span>
              <CreditCard size={20} color="#f59e0b" />
            </div>
            <span className="stat-value">{stats.pendingInvoices}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">System Status</span>
              <Activity size={20} color="#ec4899" />
            </div>
            <span className="stat-value" style={{ color: '#10b981' }}>Healthy</span>
          </div>
        </div>
      )}

      {user.role === 'lecturer' && (
        <div className="dashboard-grid">
          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Courses Taught</span>
              <BookOpen size={20} color="#6366f1" />
            </div>
            <span className="stat-value">{stats.totalCourses}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Total Students Enrolled</span>
              <Users size={20} color="#10b981" />
            </div>
            <span className="stat-value">{stats.totalStudents}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Pending Grades</span>
              <Award size={20} color="#f59e0b" />
            </div>
            <span className="stat-value">{stats.pendingInvoices}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Staff Department</span>
              <Activity size={20} color="#ec4899" />
            </div>
            <span className="stat-value" style={{ fontSize: '1.25rem', marginTop: '1rem' }}>Computer Science</span>
          </div>
        </div>
      )}

      {user.role === 'student' && (
        <div className="dashboard-grid">
          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Active Courses</span>
              <BookOpen size={20} color="#6366f1" />
            </div>
            <span className="stat-value">{stats.totalStudents}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Total Enrollments</span>
              <Users size={20} color="#10b981" />
            </div>
            <span className="stat-value">{stats.totalEnrollments}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Outstanding Invoices</span>
              <CreditCard size={20} color="#f59e0b" />
            </div>
            <span className="stat-value">{stats.pendingInvoices}</span>
          </div>

          <div className="glass-panel stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <span className="stat-label">Current GPA</span>
              <Award size={20} color="#ec4899" />
            </div>
            <span className="stat-value">{stats.gradeAverage}</span>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem', marginTop: '1rem' }}>
        <div className="glass-panel">
          <h2>Overview & Announcements</h2>
          <p style={{ marginBottom: '1rem' }}>
            Welcome to the University Management Hub. Use the left navigation sidebar to access your profile, courses, billing invoices, and notifications.
          </p>
          <div style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', borderLeft: '4px solid var(--primary-color)' }}>
            <span style={{ fontWeight: 600, color: 'white', display: 'block', marginBottom: '0.25rem' }}>Important: Semester Registration Open</span>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              Registration for the Fall 2026 term is currently active. Ensure your invoices are settled to enable module selection.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
