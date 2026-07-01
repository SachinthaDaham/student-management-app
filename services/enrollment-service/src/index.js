const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 3002;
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

const BILLING_SERVICE_URL = process.env.BILLING_SERVICE_URL || 'http://localhost:3003';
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

app.get('/api/enrollments/health', (req, res) => {
  res.json({ status: 'ok', service: 'enrollment-service' });
});

// Get enrollments (role based filtering)
app.get('/api/enrollments', authenticateToken, async (req, res) => {
  try {
    let query = `
      SELECT e.*, s.name as student_name, s.email as student_email, c.code as course_code, c.name as course_name, c.credits, c.lecturer_id
      FROM enrollments e
      JOIN students s ON e.student_id = s.id
      JOIN courses c ON e.course_id = c.id
    `;
    const params = [];

    if (req.user.role === 'student') {
      query += ` WHERE e.student_id = $1 ORDER BY e.enroll_date DESC`;
      params.push(req.user.student_id);
    } else if (req.user.role === 'lecturer') {
      query += ` WHERE c.lecturer_id = $1 ORDER BY e.enroll_date DESC`;
      params.push(req.user.lecturer_id);
    } else {
      query += ` ORDER BY e.enroll_date DESC`;
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listing enrollments:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get enrollments by student ID
app.get('/api/enrollments/student/:studentId', authenticateToken, async (req, res) => {
  const { studentId } = req.params;

  if (req.user.role === 'student' && parseInt(studentId) !== req.user.student_id) {
    return res.status(403).json({ message: 'Access denied: Cannot view other student enrollments' });
  }

  try {
    const result = await pool.query(`
      SELECT e.*, c.code as course_code, c.name as course_name, c.credits 
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      WHERE e.student_id = $1
      ORDER BY e.enroll_date DESC
    `, [studentId]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching student enrollments:', err);
    res.status(500).json({ message: err.message });
  }
});

// Enroll a student in a course
app.post('/api/enrollments', authenticateToken, async (req, res) => {
  const { student_id, course_id } = req.body;

  let targetStudentId = student_id;
  if (req.user.role === 'student') {
    // Students can only enroll themselves
    targetStudentId = req.user.student_id;
  }

  if (!targetStudentId || !course_id) {
    return res.status(400).json({ message: 'Student ID and Course ID are required' });
  }

  try {
    // 1. Check if course exists and get credits
    const courseRes = await pool.query('SELECT * FROM courses WHERE id = $1', [course_id]);
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ message: 'Course not found' });
    }
    const course = courseRes.rows[0];

    // 2. Check if student is already enrolled
    const checkRes = await pool.query(
      'SELECT id, status FROM enrollments WHERE student_id = $1 AND course_id = $2',
      [targetStudentId, course_id]
    );

    let enrollmentId;
    let enrollment;

    if (checkRes.rows.length > 0) {
      const activeEnroll = checkRes.rows[0];
      if (activeEnroll.status === 'enrolled') {
        return res.status(400).json({ message: 'Student is already enrolled in this course' });
      } else {
        // Re-enroll if dropped
        const reEnrollRes = await pool.query(
          "UPDATE enrollments SET status = 'enrolled', enroll_date = CURRENT_DATE, grade = NULL WHERE id = $1 RETURNING *",
          [activeEnroll.id]
        );
        enrollmentId = activeEnroll.id;
        enrollment = reEnrollRes.rows[0];
      }
    } else {
      // Create new enrollment
      const insertRes = await pool.query(
        'INSERT INTO enrollments (student_id, course_id, status) VALUES ($1, $2, $3) RETURNING *',
        [targetStudentId, course_id, 'enrolled']
      );
      enrollmentId = insertRes.rows[0].id;
      enrollment = insertRes.rows[0];
    }

    // 3. Find the user ID of the student to notify them
    const studentUserRes = await pool.query('SELECT user_id, name FROM students WHERE id = $1', [targetStudentId]);
    const studentUser = studentUserRes.rows[0];

    // 4. Trigger Billing Invoice Generation (Microservice call)
    try {
      const billAmount = course.credits * 300; // $300 per credit
      const billingRes = await fetch(`${BILLING_SERVICE_URL}/api/billing/invoice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': req.headers['authorization']
        },
        body: JSON.stringify({
          student_id: targetStudentId,
          enrollment_id: enrollmentId,
          amount: billAmount,
          description: `Tuition fee for ${course.code} - ${course.name} (${course.credits} credits)`
        })
      });
      if (!billingRes.ok) {
        console.error('Billing service returned error:', await billingRes.text());
      }
    } catch (billErr) {
      console.error('Could not connect to billing-service:', billErr.message);
    }

    // 5. Trigger Notification (Microservice call)
    if (studentUser && studentUser.user_id) {
      try {
        await fetch(`${NOTIFICATION_SERVICE_URL}/api/notifications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers['authorization']
          },
          body: JSON.stringify({
            user_id: studentUser.user_id,
            message: `Successfully enrolled in course: ${course.code} - ${course.name}`
          })
        });
      } catch (notifErr) {
        console.error('Could not connect to notification-service:', notifErr.message);
      }
    }

    res.status(201).json(enrollment);
  } catch (err) {
    console.error('Error during enrollment:', err);
    res.status(500).json({ message: err.message });
  }
});

// Update grade
app.put('/api/enrollments/:id/grade', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { grade } = req.body;

  if (!['admin', 'lecturer'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Forbidden: Admin or Lecturer access required' });
  }

  try {
    // Get enrollment and check lecturer permission
    const enrollRes = await pool.query(`
      SELECT e.*, c.lecturer_id, c.code as course_code, c.name as course_name, s.user_id as student_user_id
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      JOIN students s ON e.student_id = s.id
      WHERE e.id = $1
    `, [id]);

    if (enrollRes.rows.length === 0) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }

    const enrollment = enrollRes.rows[0];

    if (req.user.role === 'lecturer' && enrollment.lecturer_id !== req.user.lecturer_id) {
      return res.status(403).json({ message: 'Forbidden: You can only enter grades for your own courses' });
    }

    // Update grade and set status to completed if grade is passing
    const status = (grade && ['A', 'B', 'C', 'D'].includes(grade.toUpperCase())) ? 'completed' : 'enrolled';
    const updateRes = await pool.query(
      'UPDATE enrollments SET grade = $1, status = $2 WHERE id = $3 RETURNING *',
      [grade ? grade.toUpperCase() : null, status, id]
    );

    // Notify the student
    if (enrollment.student_user_id) {
      try {
        await fetch(`${NOTIFICATION_SERVICE_URL}/api/notifications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers['authorization']
          },
          body: JSON.stringify({
            user_id: enrollment.student_user_id,
            message: `Your final grade for ${enrollment.course_code} - ${enrollment.course_name} has been updated to ${grade}`
          })
        });
      } catch (notifErr) {
        console.error('Could not send grade notification:', notifErr.message);
      }
    }

    res.json(updateRes.rows[0]);
  } catch (err) {
    console.error('Error entering grade:', err);
    res.status(500).json({ message: err.message });
  }
});

// Drop an enrollment (updates status to 'dropped')
app.delete('/api/enrollments/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const enrollRes = await pool.query('SELECT student_id, course_id FROM enrollments WHERE id = $1', [id]);
    if (enrollRes.rows.length === 0) {
      return res.status(404).json({ message: 'Enrollment not found' });
    }

    const enrollment = enrollRes.rows[0];

    if (req.user.role === 'student' && enrollment.student_id !== req.user.student_id) {
      return res.status(403).json({ message: 'Access denied: Cannot drop other student enrollments' });
    }

    // Set status to dropped
    const updateRes = await pool.query(
      "UPDATE enrollments SET status = 'dropped' WHERE id = $1 RETURNING *",
      [id]
    );

    // Notify student & lecturer
    const courseRes = await pool.query('SELECT code, name FROM courses WHERE id = $1', [enrollment.course_id]);
    const studentUserRes = await pool.query('SELECT user_id FROM students WHERE id = $1', [enrollment.student_id]);

    if (studentUserRes.rows.length > 0 && studentUserRes.rows[0].user_id) {
      try {
        await fetch(`${NOTIFICATION_SERVICE_URL}/api/notifications`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers['authorization']
          },
          body: JSON.stringify({
            user_id: studentUserRes.rows[0].user_id,
            message: `You have successfully dropped the course: ${courseRes.rows[0].code}`
          })
        });
      } catch (e) {}
    }

    res.json({ message: 'Course dropped successfully', enrollment: updateRes.rows[0] });
  } catch (err) {
    console.error('Error dropping course:', err);
    res.status(500).json({ message: err.message });
  }
});

app.listen(port, () => {
  console.log(`Enrollment service listening on port ${port}`);
});
