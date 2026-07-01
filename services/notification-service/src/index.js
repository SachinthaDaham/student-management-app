const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 3004;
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

app.get('/api/notifications/health', (req, res) => {
  res.json({ status: 'ok', service: 'notification-service' });
});

// Create notification (usually triggered internally)
app.post('/api/notifications', authenticateToken, async (req, res) => {
  const { user_id, message } = req.body;

  if (!user_id || !message) {
    return res.status(400).json({ message: 'User ID and message are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO notifications (user_id, message, is_read) 
       VALUES ($1, $2, false) RETURNING *`,
      [user_id, message]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating notification:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get logged-in user's notifications
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM notifications 
       WHERE user_id = $1 
       ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error listing notifications:', err);
    res.status(500).json({ message: err.message });
  }
});

// Mark single notification as read
app.put('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const checkRes = await pool.query('SELECT user_id FROM notifications WHERE id = $1', [id]);
    if (checkRes.rows.length === 0) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    if (checkRes.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'Access denied: Cannot edit another user\'s notification' });
    }

    const result = await pool.query(
      `UPDATE notifications SET is_read = true WHERE id = $1 RETURNING *`,
      [id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error reading notification:', err);
    res.status(500).json({ message: err.message });
  }
});

// Mark all as read
app.put('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = true WHERE user_id = $1`,
      [req.user.id]
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    console.error('Error reading all notifications:', err);
    res.status(500).json({ message: err.message });
  }
});

app.listen(port, () => {
  console.log(`Notification service listening on port ${port}`);
});
