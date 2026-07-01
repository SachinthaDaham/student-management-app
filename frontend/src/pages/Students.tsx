import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import { Search, Plus, Edit2, Trash2, X, AlertCircle } from 'lucide-react';

interface StudentsProps {
  user: any;
}

export default function Students({ user }: StudentsProps) {
  const { showToast } = useOutletContext<any>();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  // Form states
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
    name: '',
    major: ''
  });

  const fetchStudents = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/api/students');
      setStudents(res.data);
    } catch (err: any) {
      console.error('Error fetching students:', err);
      setError('Failed to load students directory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.username || !formData.password || !formData.email || !formData.name || !formData.major) {
      setError('Please fill in all fields');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Use auth register to create user + student profile transactionally
      await axios.post('/api/auth/register', {
        username: formData.username,
        password: formData.password,
        email: formData.email,
        role: 'student',
        name: formData.name,
        major: formData.major
      });

      setIsAddModalOpen(false);
      setFormData({ username: '', password: '', email: '', name: '', major: '' });
      showToast('Student profile and user account created successfully!', 'success');
      fetchStudents();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create student account');
      setLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.major) {
      setError('Please fill in name, email, and major');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await axios.put(`/api/students/${selectedStudent.id}`, {
        name: formData.name,
        email: formData.email,
        major: formData.major
      });

      setIsEditModalOpen(false);
      setSelectedStudent(null);
      setFormData({ username: '', password: '', email: '', name: '', major: '' });
      showToast('Student profile updated successfully!', 'success');
      fetchStudents();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update student profile');
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this student profile?')) {
      return;
    }

    try {
      await axios.delete(`/api/students/${id}`);
      showToast('Student profile deleted successfully!', 'success');
      fetchStudents();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete student');
    }
  };

  const openEditModal = (student: any) => {
    setSelectedStudent(student);
    setFormData({
      username: '',
      password: '',
      email: student.email,
      name: student.name,
      major: student.major
    });
    setIsEditModalOpen(true);
  };

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.major.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isAdmin = user.role === 'admin';

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1>Student Directory</h1>
          <p style={{ marginTop: '-1rem' }}>Manage enrolled students and profiles</p>
        </div>
        {isAdmin && (
          <button 
            onClick={() => {
              setError('');
              setFormData({ username: '', password: '', email: '', name: '', major: '' });
              setIsAddModalOpen(true);
            }}
            style={{ 
              background: 'var(--primary-color)', 
              color: 'white', 
              border: 'none', 
              padding: '0.65rem 1.25rem', 
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <Plus size={18} />
            Add Student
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

      {/* Search Bar */}
      <div className="glass-panel" style={{ padding: '1rem', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <Search size={18} color="var(--text-secondary)" />
        <input 
          type="text" 
          placeholder="Search students by name, email, or major..." 
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'white',
            fontSize: '1rem'
          }}
        />
      </div>

      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        {loading && students.length === 0 ? (
          <p>Loading students directory...</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Major</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((student) => (
                <tr key={student.id}>
                  <td>#{student.id}</td>
                  <td style={{ fontWeight: 600, color: 'white' }}>{student.name}</td>
                  <td>{student.email}</td>
                  <td>{student.major}</td>
                  <td style={{ textAlign: 'right' }}>
                    <button 
                      onClick={() => openEditModal(student)}
                      style={{ 
                        background: 'transparent', 
                        border: '1px solid var(--border-color)', 
                        color: 'white', 
                        padding: '0.35rem 0.65rem', 
                        borderRadius: '6px', 
                        cursor: 'pointer', 
                        marginRight: '0.5rem',
                        fontSize: '0.85rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem'
                      }}
                    >
                      <Edit2 size={12} />
                      Edit
                    </button>
                    {isAdmin && (
                      <button 
                        onClick={() => handleDelete(student.id)}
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
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filteredStudents.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No students matching search criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Student Modal */}
      {isAddModalOpen && (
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
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={() => setIsAddModalOpen(false)}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', cursor: 'pointer', color: 'white' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '1.5rem' }}>Add New Student Profile</h2>

            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Username</label>
                  <input type="text" name="username" value={formData.username} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Password</label>
                  <input type="password" name="password" value={formData.password} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Full Name</label>
                <input type="text" name="name" value={formData.name} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email</label>
                <input type="email" name="email" value={formData.email} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Major / Course of Study</label>
                <input type="text" name="major" value={formData.major} onChange={handleInputChange} placeholder="e.g., Computer Science" required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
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
                Create Account
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal */}
      {isEditModalOpen && (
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
          <div className="glass-panel" style={{ width: '100%', maxWidth: '500px', position: 'relative' }}>
            <button 
              onClick={() => setIsEditModalOpen(false)}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', cursor: 'pointer', color: 'white' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '1.5rem' }}>Edit Student Profile</h2>

            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Full Name</label>
                <input type="text" name="name" value={formData.name} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Email</label>
                <input type="email" name="email" value={formData.email} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Major / Course of Study</label>
                <input type="text" name="major" value={formData.major} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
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
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
