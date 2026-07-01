import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import axios from 'axios';
import { BookOpen, Plus, Edit2, Trash2, X, GraduationCap, AlertCircle, CheckCircle } from 'lucide-react';

interface CoursesProps {
  user: any;
}

export default function Courses({ user }: CoursesProps) {
  const { showToast } = useOutletContext<any>();
  const [courses, setCourses] = useState<any[]>([]);
  const [lecturers, setLecturers] = useState<any[]>([]);
  const [myEnrollments, setMyEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [creditsFilter, setCreditsFilter] = useState('all');

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<any>(null);

  // Form states
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    credits: 3,
    lecturer_id: ''
  });

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const [coursesRes, lecturersRes] = await Promise.all([
        axios.get('/api/courses'),
        axios.get('/api/courses/lecturers')
      ]);
      setCourses(coursesRes.data);
      setLecturers(lecturersRes.data);

      if (user.role === 'student') {
        const enrollRes = await axios.get('/api/enrollments');
        setMyEnrollments(enrollRes.data);
      }
    } catch (err: any) {
      console.error('Error fetching course data:', err);
      setError('Failed to load courses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleEnroll = async (courseId: number) => {
    setError('');
    setSuccessMsg('');
    try {
      await axios.post('/api/enrollments', { course_id: courseId });
      showToast('Enrolled successfully! Tuition statement generated.', 'success');
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to enroll in course');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.name || !formData.credits) {
      setError('Please fill in code, name and credits.');
      return;
    }

    setLoading(true);
    setError('');
    const coursePayload = {
      ...formData,
      credits: parseInt(formData.credits.toString()),
      lecturer_id: formData.lecturer_id ? parseInt(formData.lecturer_id.toString()) : null
    };

    try {
      if (selectedCourse) {
        // Edit course
        await axios.put(`/api/courses/${selectedCourse.id}`, coursePayload);
        showToast('Course updated successfully!', 'success');
      } else {
        // Create course
        await axios.post('/api/courses', coursePayload);
        showToast('Course created successfully!', 'success');
      }

      setIsModalOpen(false);
      setSelectedCourse(null);
      setFormData({ code: '', name: '', description: '', credits: 3, lecturer_id: '' });
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save course');
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this course?')) {
      return;
    }

    try {
      await axios.delete(`/api/courses/${id}`);
      showToast('Course deleted successfully!', 'success');
      fetchData();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete course');
    }
  };

  const openAddModal = () => {
    setSelectedCourse(null);
    setFormData({ code: '', name: '', description: '', credits: 3, lecturer_id: '' });
    setError('');
    setIsModalOpen(true);
  };

  const openEditModal = (course: any) => {
    setSelectedCourse(course);
    setFormData({
      code: course.code,
      name: course.name,
      description: course.description || '',
      credits: course.credits,
      lecturer_id: course.lecturer_id ? course.lecturer_id.toString() : ''
    });
    setError('');
    setIsModalOpen(true);
  };

  const isEnrolled = (courseId: number) => {
    return myEnrollments.some(e => e.course_id === courseId && e.status === 'enrolled');
  };

  const isCompleted = (courseId: number) => {
    return myEnrollments.some(e => e.course_id === courseId && e.status === 'completed');
  };

  const filteredCourses = courses.filter(c => {
    const matchesSearch = c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (c.lecturer_name && c.lecturer_name.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCredits = creditsFilter === 'all' || c.credits.toString() === creditsFilter;
    return matchesSearch && matchesCredits;
  });

  const canManage = ['admin', 'lecturer'].includes(user.role);
  const isAdmin = user.role === 'admin';

  return (
    <div className="page-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <div>
          <h1>Courses Catalog</h1>
          <p style={{ marginTop: '-1rem' }}>Browse university course modules and syllabus listings</p>
        </div>
        {canManage && (
          <button 
            onClick={openAddModal}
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
            Create Course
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

      {successMsg && (
        <div style={{
          background: 'rgba(16, 185, 129, 0.15)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          padding: '1rem',
          borderRadius: '8px',
          color: '#a7f3d0',
          marginBottom: '1.5rem',
          fontSize: '0.875rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <CheckCircle size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Search & Filter Panel */}
      <div className="glass-panel" style={{ padding: '1rem', marginBottom: '1.5rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '260px' }}>
          <input 
            type="text" 
            placeholder="Search by code, title, description, or lecturer..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '0.6rem 1rem',
              color: 'white',
              outline: 'none',
              fontSize: '0.95rem'
            }}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Credits:</span>
          <select 
            value={creditsFilter}
            onChange={(e) => setCreditsFilter(e.target.value)}
            style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '0.6rem 1rem',
              color: 'white',
              outline: 'none',
              fontSize: '0.95rem',
              cursor: 'pointer'
            }}
          >
            <option value="all" style={{ background: '#0f172a' }}>All Credits</option>
            <option value="3" style={{ background: '#0f172a' }}>3 Credits</option>
            <option value="4" style={{ background: '#0f172a' }}>4 Credits</option>
          </select>
        </div>
      </div>

      {/* Courses List */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {loading && courses.length === 0 ? (
          <p>Loading catalog modules...</p>
        ) : (
          filteredCourses.map((course) => {
            const enrolled = isEnrolled(course.id);
            const completed = isCompleted(course.id);

            return (
              <div key={course.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', background: 'rgba(99, 102, 241, 0.15)', border: '1px solid rgba(99, 102, 241, 0.3)', color: '#a5b4fc', padding: '0.25rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
                      {course.code}
                    </span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      {course.credits} Credits
                    </span>
                  </div>
                  <h3 style={{ fontSize: '1.2rem', marginTop: '0.5rem', fontWeight: 600, color: 'white' }}>{course.name}</h3>
                  <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', minHeight: '60px' }}>{course.description || 'No description available for this course module.'}</p>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem', fontSize: '0.85rem' }}>
                    <GraduationCap size={16} color="var(--text-secondary)" />
                    <span style={{ color: 'var(--text-secondary)' }}>Lecturer:</span>
                    <span style={{ color: 'white', fontWeight: 500 }}>{course.lecturer_name || 'Unassigned'}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  {/* Action Buttons */}
                  {user.role === 'student' && (
                    <>
                      {enrolled ? (
                        <button disabled style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'not-allowed', width: '100%' }}>
                          Enrolled
                        </button>
                      ) : completed ? (
                        <button disabled style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', color: '#10b981', padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'not-allowed', width: '100%' }}>
                          Completed
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleEnroll(course.id)}
                          style={{ background: 'var(--primary-color)', border: 'none', color: 'white', padding: '0.5rem 1rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, width: '100%' }}
                        >
                          Enroll Course
                        </button>
                      )}
                    </>
                  )}

                  {canManage && (
                    <>
                      {/* Check if they can edit (Admin can always edit, lecturer can edit if they teach it) */}
                      {(isAdmin || course.lecturer_id === user.lecturer_id) && (
                        <button 
                          onClick={() => openEditModal(course)}
                          style={{ background: 'transparent', border: '1px solid var(--border-color)', color: 'white', padding: '0.4rem 0.8rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <Edit2 size={12} />
                          Edit
                        </button>
                      )}

                      {isAdmin && (
                        <button 
                          onClick={() => handleDelete(course.id)}
                          style={{ background: 'transparent', border: '1px solid #ef4444', color: '#ef4444', padding: '0.4rem 0.8rem', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
        {filteredCourses.length === 0 && !loading && (
          <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>
            No course modules found matching the criteria.
          </div>
        )}
      </div>

      {/* Course Modal */}
      {isModalOpen && (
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
              onClick={() => setIsModalOpen(false)}
              style={{ position: 'absolute', top: '16px', right: '16px', background: 'transparent', border: 'none', cursor: 'pointer', color: 'white' }}
            >
              <X size={20} />
            </button>
            <h2 style={{ marginBottom: '1.5rem' }}>{selectedCourse ? 'Edit Course Module' : 'Create Course Module'}</h2>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Course Code</label>
                  <input type="text" name="code" value={formData.code} onChange={handleInputChange} placeholder="e.g. CS102" required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Credits</label>
                  <input type="number" name="credits" min="1" max="10" value={formData.credits} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Course Name</label>
                <input type="text" name="name" value={formData.name} onChange={handleInputChange} required style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Description</label>
                <textarea name="description" value={formData.description} onChange={handleInputChange} rows={3} style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none', resize: 'vertical' }} />
              </div>

              {isAdmin && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <label style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Assigned Lecturer</label>
                  <select name="lecturer_id" value={formData.lecturer_id} onChange={handleInputChange} style={{ background: 'rgba(15,23,42,0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.5rem', color: 'white', outline: 'none' }}>
                    <option value="" style={{ background: '#0f172a' }}>Unassigned</option>
                    {lecturers.map(l => (
                      <option key={l.id} value={l.id} style={{ background: '#0f172a' }}>{l.name} - {l.department}</option>
                    ))}
                  </select>
                </div>
              )}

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
                {selectedCourse ? 'Save Changes' : 'Create Course'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
