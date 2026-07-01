const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const app = express();
const port = process.env.PORT || 3005;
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

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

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

app.get('/api/auth/health', async (req, res) => {
  try {
    const dbRes = await pool.query('SELECT 1 as is_alive');
    res.json({ status: 'ok', service: 'auth-service', db_connected: dbRes.rows.length > 0 });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// Register a new user and create their profile
app.post('/api/auth/register', async (req, res) => {
  const { username, password, email, role, name, major, department } = req.body;

  if (!username || !password || !email || !role) {
    return res.status(400).json({ message: 'Username, password, email, and role are required' });
  }

  if (!['admin', 'student', 'lecturer'].includes(role)) {
    return res.status(400).json({ message: 'Invalid role' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Insert into users table
    const hashedPassword = hashPassword(password);
    let userId;
    try {
      const userRes = await client.query(
        `INSERT INTO users (username, password, email, role) VALUES ($1, $2, $3, $4) RETURNING id`,
        [username, hashedPassword, email, role]
      );
      userId = userRes.rows[0].id;
    } catch (err) {
      if (err.code === '23505') {
        return res.status(400).json({ message: 'Username or email already exists' });
      }
      throw err;
    }

    let studentId = null;
    let lecturerId = null;

    // 2. Insert into role-specific tables
    if (role === 'student') {
      const studentName = name || username;
      const studentMajor = major || 'Undeclared';
      const studentRes = await client.query(
        `INSERT INTO students (user_id, name, email, major) VALUES ($1, $2, $3, $4) RETURNING id`,
        [userId, studentName, email, studentMajor]
      );
      studentId = studentRes.rows[0].id;
    } else if (role === 'lecturer') {
      const lecturerName = name || username;
      const lecturerDept = department || 'General';
      const lecturerRes = await client.query(
        `INSERT INTO lecturers (user_id, name, email, department) VALUES ($1, $2, $3, $4) RETURNING id`,
        [userId, lecturerName, email, lecturerDept]
      );
      lecturerId = lecturerRes.rows[0].id;
    }

    await client.query('COMMIT');

    // Generate JWT
    const token = jwt.sign(
      { id: userId, username, email, role, student_id: studentId, lecturer_id: lecturerId },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: { id: userId, username, email, role, student_id: studentId, lecturer_id: lecturerId }
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error during registration:', err);
    res.status(500).json({ message: 'Internal server error', error: err.message });
  } finally {
    client.release();
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  try {
    const userRes = await pool.query(`SELECT * FROM users WHERE username = $1`, [username]);
    if (userRes.rows.length === 0) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const user = userRes.rows[0];
    const hashedPassword = hashPassword(password);

    if (user.password !== hashedPassword) {
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    let studentId = null;
    let lecturerId = null;

    if (user.role === 'student') {
      const studentRes = await pool.query(`SELECT id FROM students WHERE user_id = $1`, [user.id]);
      if (studentRes.rows.length > 0) {
        studentId = studentRes.rows[0].id;
      }
    } else if (user.role === 'lecturer') {
      const lecturerRes = await pool.query(`SELECT id FROM lecturers WHERE user_id = $1`, [user.id]);
      if (lecturerRes.rows.length > 0) {
        lecturerId = lecturerRes.rows[0].id;
      }
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email, role: user.role, student_id: studentId, lecturer_id: lecturerId },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: { id: user.id, username: user.username, email: user.email, role: user.role, student_id: studentId, lecturer_id: lecturerId }
    });
  } catch (err) {
    console.error('Error during login:', err);
    res.status(500).json({ message: 'Internal server error', error: err.message });
  }
});

// Get current user profile details
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const userRes = await pool.query(`SELECT id, username, email, role FROM users WHERE id = $1`, [req.user.id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = userRes.rows[0];
    let profileDetails = {};

    if (user.role === 'student') {
      const studentRes = await pool.query(`SELECT * FROM students WHERE user_id = $1`, [user.id]);
      if (studentRes.rows.length > 0) {
        profileDetails = studentRes.rows[0];
      }
    } else if (user.role === 'lecturer') {
      const lecturerRes = await pool.query(`SELECT * FROM lecturers WHERE user_id = $1`, [user.id]);
      if (lecturerRes.rows.length > 0) {
        profileDetails = lecturerRes.rows[0];
      }
    }

    res.json({
      ...user,
      profile: profileDetails
    });
  } catch (err) {
    console.error('Error fetching user profile:', err);
    res.status(500).json({ message: 'Internal server error', error: err.message });
  }
});

// Admin-only list of users
app.get('/api/auth/users', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Forbidden: Admin access required' });
  }

  try {
    const result = await pool.query(`
      SELECT u.id, u.username, u.email, u.role, u.created_at,
             s.name as student_name, s.major,
             l.name as lecturer_name, l.department
      FROM users u
      LEFT JOIN students s ON u.id = s.user_id
      LEFT JOIN lecturers l ON u.id = l.user_id
      ORDER BY u.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listing users:', err);
    res.status(500).json({ message: 'Internal server error', error: err.message });
  }
});

app.listen(port, () => {
  console.log(`auth-service listening on port ${port}`);
});
