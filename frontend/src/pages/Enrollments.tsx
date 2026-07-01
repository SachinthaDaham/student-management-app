import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import { UserPlus, Award, Trash2, X, AlertCircle } from 'lucide-react';

interface EnrollmentsProps {
  user: any;
}

export default function Enrollments({ user }: EnrollmentsProps) {
  const { showToast } = useOutletContext<any>();
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Grading Modal State
  const [selectedEnrollment, setSelectedEnrollment] = useState<any>(null);
  const [grade, setGrade] = useState('');
  const [isGradingOpen, setIsGradingOpen] = useState(false);

  const fetchEnrollments = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/enrollments');
      setEnrollments(res.data);
    } catch (err: any) {
      console.error('Error fetching enrollments:', err);
      setError('Failed to load enrollments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnrollments();
  }, []);

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grade) return;

    setLoading(true);
    try {
      await axios.put(`/api/enrollments/${selectedEnrollment.id}/grade`, { grade });
      showToast('Grade updated successfully!', 'success');
      setIsGradingOpen(false);
      setSelectedEnrollment(null);
      setGrade('');
      fetchEnrollments();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update grade');
      setLoading(false);
    }
  };

  const handleDrop = async (id: number) => {
    if (!window.confirm('Are you sure you want to drop this course?')) {
      return;
    }

    try {
      await axios.delete(`/api/enrollments/${id}`);
      showToast('Course module dropped successfully.', 'success');
      fetchEnrollments();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to drop course');
    }
  };

  const openGradingModal = (enrollment: any) => {
    setSelectedEnrollment(enrollment);
    setGrade(enrollment.grade || '');
    setIsGradingOpen(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return '#10b981'; // Green
      case 'dropped': return '#ef4444'; // Red
      case 'enrolled':
      default:
        return '#3b82f6'; // Blue
    }
  };

  const isLecturerOrAdmin = ['admin', 'lecturer'].includes(user.role);

  return (
    <div className="page-container">
      <div style={{ marginBottom: '1.5rem' }}>
        <h1>Enrollment Tracker</h1>
        <p style={{ marginTop: '-1rem' }}>
          {isLecturerOrAdmin 
            ? 'Track class lists and record module grades' 
            : 'View your course enrollments and final module grades'}
        </p>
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

      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        {loading && enrollments.length === 0 ? (
          <p>Loading enrollment rosters...</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Enrollment ID</th>
                <th>Course</th>
                {isLecturerOrAdmin && <th>Student</th>}
                <th>Credits</th>
                <th>Enroll Date</th>
                <th>Status</th>
                <th>Grade</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map((enroll) => (
                <tr key={enroll.id}>
                  <td>#{enroll.id}</td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'white' }}>{enroll.course_name}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{enroll.course_code}</div>
                  </td>
                  {isLecturerOrAdmin && (
                    <td>
                      <div style={{ fontWeight: 500, color: 'white' }}>{enroll.student_name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{enroll.student_email}</div>
                    </td>
                  )}
                  <td>{enroll.credits}</td>
                  <td>{new Date(enroll.enroll_date).toLocaleDateString()}</td>
                  <td>
                    <span style={{ 
                      fontSize: '0.75rem', 
                      background: `${getStatusColor(enroll.status)}1a`, 
                      border: `1px solid ${getStatusColor(enroll.status)}4d`, 
                      color: getStatusColor(enroll.status),
                      padding: '0.25rem 0.5rem', 
                      borderRadius: '4px',
                      fontWeight: 600,
                      textTransform: 'uppercase'
                    }}>
                      {enroll.status}
                    </span>
                  </td>
                  <td style={{ fontWeight: 'bold', color: '#f59e0b', fontSize: '1.1rem' }}>
                    {enroll.grade || '—'}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {isLecturerOrAdmin && enroll.status === 'enrolled' && (
                      <button 
                        onClick={() => openGradingModal(enroll)}
                        style={{ 
                          background: 'var(--primary-color)', 
                          border: 'none', 
                          color: 'white', 
                          padding: '0.35rem 0.65rem', 
                          borderRadius: '6px', 
                          cursor: 'pointer', 
                          fontSize: '0.85rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem'
                        }}
                      >
                        <Award size={12} />
                        Enter Grade
                      </button>
                    )}
                    {user.role === 'student' && enroll.status === 'enrolled' && (
                      <button 
                        onClick={() => handleDrop(enroll.id)}
                        style={{ 
                          background: 'transparent', 
                          border: '1px solid #ef4444', 
                          color: '#ef4444', 
                          padding: '0.35rem 0.65rem', 
                          borderRadius: '6px', 
                          cursor: 'pointer',
                          fontSize: '0.85rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.25rem'
                        }}
                      >
                        <Trash2 size={12} />
                        Drop Module
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {enrollments.length === 0 && (
                <tr>
                  <td colSpan={isLecturerOrAdmin ? 8 : 7} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No enrollments found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Grading Modal */}
      {isGradingOpen && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.8)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000,
          padding: '1rem'
        }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '400px', position: 'relative' }}>
            <button 
              onClick={() => setIsGradingOpen(false)}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', cursor: 'pointer', color: 'white' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '1rem' }}>Record Course Grade</h2>
            <p style={{ fontSize: '0.875rem', marginBottom: '1.25rem' }}>
              Assign grade to <strong style={{ color: 'white' }}>{selectedEnrollment.student_name}</strong> for <strong style={{ color: 'white' }}>{selectedEnrollment.course_code}</strong>.
            </p>

            <form onSubmit={handleGradeSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Grade</label>
                <select 
                  value={grade} 
                  onChange={(e) => setGrade(e.target.value)} 
                  required
                  style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }}
                >
                  <option value="" disabled style={{ background: '#0f172a' }}>Select Letter Grade</option>
                  <option value="A" style={{ background: '#0f172a' }}>A (Excellent - 4.0)</option>
                  <option value="B" style={{ background: '#0f172a' }}>B (Good - 3.0)</option>
                  <option value="C" style={{ background: '#0f172a' }}>C (Satisfactory - 2.0)</option>
                  <option value="D" style={{ background: '#0f172a' }}>D (Poor - 1.0)</option>
                  <option value="F" style={{ background: '#0f172a' }}>F (Fail - 0.0)</option>
                </select>
              </div>

              <button 
                type="submit" 
                style={{ 
                  background: 'var(--primary-color)', 
                  color: 'white', 
                  border: 'none', 
                  padding: '0.75rem', 
                  borderRadius: '6px', 
                  fontWeight: 600, 
                  cursor: 'pointer',
                  marginTop: '0.5rem'
                }}
              >
                Submit Grade
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
