const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'secret_jwt_key_uni_manage';

app.use(cors());
app.use(express.json());

// Request logger middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: process.env.POSTGRES_PORT || 5432,
  user: process.env.POSTGRES_USER || 'root',
  password: process.env.POSTGRES_PASSWORD || 'supersecretpassword',
  database: process.env.POSTGRES_DB || 'master_db',
});

// Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Access token missing' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ message: 'Invalid or expired token' });
    req.user = user;
    next();
  });
};

app.get('/api/courses/health', (req, res) => {
  res.json({ status: 'ok', service: 'course-service' });
});

// Get all courses (anyone logged in can view)
app.get('/api/courses', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*, l.name as lecturer_name 
      FROM courses c 
      LEFT JOIN lecturers l ON c.lecturer_id = l.id 
      ORDER BY c.code ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching courses:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get all lecturers (useful for course management dropdowns)
app.get('/api/courses/lecturers', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM lecturers ORDER BY name ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching lecturers:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get course by ID
app.get('/api/courses/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(`
      SELECT c.*, l.name as lecturer_name 
      FROM courses c 
      LEFT JOIN lecturers l ON c.lecturer_id = l.id 
      WHERE c.id = $1
    `, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching course details:', err);
    res.status(500).json({ message: err.message });
  }
});

// Create a new course
app.post('/api/courses', authenticateToken, async (req, res) => {
  if (!['admin', 'lecturer'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden: Admin or Lecturer access required' });
  }

  const { code, name, description, credits, lecturer_id } = req.body;
  if (!code || !name || !credits) {
    return res.status(400).json({ message: 'Course code, name, and credits are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO courses (code, name, description, credits, lecturer_id) 
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [code, name, description || '', credits, lecturer_id || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ message: 'Course code already exists' });
    }
    console.error('Error creating course:', err);
    res.status(500).json({ message: err.message });
  }
});

// Update a course
app.put('/api/courses/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { code, name, description, credits, lecturer_id } = req.body;

  if (!['admin', 'lecturer'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden: Admin or Lecturer access required' });
  }

  // If lecturer, they should only be able to update their own course
  if (req.user.role === 'lecturer') {
    const checkCourse = await pool.query('SELECT lecturer_id FROM courses WHERE id = $1', [id]);
    if (checkCourse.rows.length > 0 && checkCourse.rows[0].lecturer_id !== req.user.lecturer_id) {
      return res.status(403).json({ message: 'Forbidden: You can only edit courses assigned to you' });
    }
  }

  if (!code || !name || !credits) {
    return res.status(400).json({ message: 'Course code, name, and credits are required' });
  }

  try {
    const result = await pool.query(
      `UPDATE courses 
       SET code = $1, name = $2, description = $3, credits = $4, lecturer_id = $5 
       WHERE id = $6 RETURNING *`,
      [code, name, description || '', credits, lecturer_id || null, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating course:', err);
    res.status(500).json({ message: err.message });
  }
});

// Delete a course
app.delete('/api/courses/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }

  const { id } = req.params;
  try {
    const result = await pool.query('DELETE FROM courses WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }
    res.json({ message: 'Course deleted successfully', course: result.rows[0] });
  } catch (err) {
    console.error('Error deleting course:', err);
    res.status(500).json({ message: err.message });
  }
});

app.listen(port, () => {
  console.log(`course-service listening on port ${port}`);
});
