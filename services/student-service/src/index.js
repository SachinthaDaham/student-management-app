const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 3000;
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

app.get('/api/students/health', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT 1 as is_alive');
    res.json({ 
      status: 'ok', 
      service: 'student-service',
      db_connected: dbRes.rows.length > 0 
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Get all students
app.get('/api/students', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'student') {
      // Students can only see their own profile
      const result = await pool.query('SELECT * FROM students WHERE id = $1', [req.user.student_id]);
      return res.json(result.rows);
    }

    // Admins and Lecturers can see all students
    const result = await pool.query('SELECT * FROM students ORDER BY name ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching students:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get student by ID
app.get('/api/students/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  if (req.user.role === 'student' && parseInt(id) !== req.user.student_id) {
    return res.status(403).json({ message: 'Access denied: Cannot view other student profiles' });
  }

  try {
    const result = await pool.query('SELECT * FROM students WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error fetching student details:', err);
    res.status(500).json({ message: err.message });
  }
});

// Create student profile
app.post('/api/students', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }

  const { name, email, major, user_id } = req.body;
  if (!name || !email || !major) {
    return res.status(400).json({ message: 'Name, email, and major are required' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO students (name, email, major, user_id) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, email, major, user_id || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating student profile:', err);
    res.status(500).json({ message: err.message });
  }
});

// Update student profile
app.put('/api/students/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, email, major } = req.body;

  if (req.user.role === 'student' && parseInt(id) !== req.user.student_id) {
    return res.status(403).json({ message: 'Access denied: Cannot update other student profiles' });
  }

  if (!name || !email || !major) {
    return res.status(400).json({ message: 'Name, email, and major are required' });
  }

  try {
    const result = await pool.query(
      'UPDATE students SET name = $1, email = $2, major = $3 WHERE id = $4 RETURNING *',
      [name, email, major, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating student profile:', err);
    res.status(500).json({ message: err.message });
  }
});

// Delete student profile
app.delete('/api/students/:id', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }

  const { id } = req.params;

  try {
    const result = await pool.query('DELETE FROM students WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Student not found' });
    }
    res.json({ message: 'Student deleted successfully', student: result.rows[0] });
  } catch (err) {
    console.error('Error deleting student profile:', err);
    res.status(500).json({ message: err.message });
  }
});

app.listen(port, () => {
  console.log(`Student service listening on port ${port}`);
});
