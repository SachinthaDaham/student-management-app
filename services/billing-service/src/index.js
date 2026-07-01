const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 3003;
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

const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3004';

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

app.get('/api/billing/health', (req, res) => {
  res.json({ status: 'ok', service: 'billing-service' });
});

// Create a new invoice (Admin or Enrollment Service)
app.post('/api/billing/invoice', authenticateToken, async (req, res) => {
  const { student_id, enrollment_id, amount, description } = req.body;

  if (!student_id || !amount || !description) {
    return res.status(400).json({ message: 'Student ID, amount, and description are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO billing (student_id, enrollment_id, amount, description, status) 
       VALUES ($1, $2, $3, $4, 'unpaid') RETURNING *`,
      [student_id, enrollment_id || null, amount, description]
    );

    // Get student user ID to create notification
    const studentRes = await pool.query('SELECT user_id FROM students WHERE id = $1', [student_id]);
    if (studentRes.rows.length > 0 && studentRes.rows[0].user_id) {
      try {
        await fetch(`${NOTIFICATION_SERVICE_URL}/api/notifications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers['authorization']
          },
          body: JSON.stringify({
            user_id: studentRes.rows[0].user_id,
            message: `New Invoice Issued: $${parseFloat(amount).toFixed(2)} - ${description}`
          })
        });
      } catch (e) {
        console.error('Could not send billing notification:', e.message);
      }
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error generating invoice:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get all bills
app.get('/api/billing', authenticateToken, async (req, res) => {
  try {
    let query = `
      SELECT b.*, s.name as student_name, s.email as student_email 
      FROM billing b 
      JOIN students s ON b.student_id = s.id
    `;
    const params = [];

    if (req.user.role === 'student') {
      query += ` WHERE b.student_id = $1 ORDER BY b.created_at DESC`;
      params.push(req.user.student_id);
    } else {
      query += ` ORDER BY b.created_at DESC`;
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listing invoices:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get invoices for a student
app.get('/api/billing/student/:studentId', authenticateToken, async (req, res) => {
  const { studentId } = req.params;

  if (req.user.role === 'student' && parseInt(studentId) !== req.user.student_id) {
    return res.status(403).json({ message: 'Access denied: Cannot view other student invoices' });
  }

  try {
    const result = await pool.query(
      `SELECT * FROM billing WHERE student_id = $1 ORDER BY created_at DESC`,
      [studentId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching student invoices:', err);
    res.status(500).json({ message: err.message });
  }
});

// Pay an invoice (mock payment)
app.post('/api/billing/:id/pay', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // Check bill existence & ownership
    const billRes = await pool.query('SELECT * FROM billing WHERE id = $1', [id]);
    if (billRes.rows.length === 0) {
      return res.status(404).json({ message: 'Invoice not found' });
    }

    const bill = billRes.rows[0];
    if (req.user.role === 'student' && bill.student_id !== req.user.student_id) {
      return res.status(403).json({ message: 'Access denied: Cannot pay another student\'s invoice' });
    }

    if (bill.status === 'paid') {
      return res.status(400).json({ message: 'Invoice is already paid' });
    }

    // Update bill
    const updateRes = await pool.query(
      "UPDATE billing SET status = 'paid', paid_date = NOW() WHERE id = $1 RETURNING *",
      [id]
    );

    // Notify student
    const studentRes = await pool.query('SELECT user_id FROM students WHERE id = $1', [bill.student_id]);
    if (studentRes.rows.length > 0 && studentRes.rows[0].user_id) {
      try {
        await fetch(`${NOTIFICATION_SERVICE_URL}/api/notifications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers['authorization']
          },
          body: JSON.stringify({
            user_id: studentRes.rows[0].user_id,
            message: `Payment Received: $${parseFloat(bill.amount).toFixed(2)} paid successfully for: ${bill.description}`
          })
        });
      } catch (e) {
        console.error('Could not send payment notification:', e.message);
      }
    }

    res.json({ message: 'Payment successful', bill: updateRes.rows[0] });
  } catch (err) {
    console.error('Error paying invoice:', err);
    res.status(500).json({ message: err.message });
  }
});

app.listen(port, () => {
  console.log(`Billing service listening on port ${port}`);
});
