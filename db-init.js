const { Pool } = require('pg');
const crypto = require('crypto');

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

const dropTablesQuery = `
  DROP TABLE IF EXISTS notifications CASCADE;
  DROP TABLE IF EXISTS billing CASCADE;
  DROP TABLE IF EXISTS enrollments CASCADE;
  DROP TABLE IF EXISTS courses CASCADE;
  DROP TABLE IF EXISTS lecturers CASCADE;
  DROP TABLE IF EXISTS students CASCADE;
  DROP TABLE IF EXISTS users CASCADE;
`;

const createTablesQuery = `
  CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'student', 'lecturer')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    major VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE lecturers (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    department VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE courses (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    credits INTEGER NOT NULL DEFAULT 3,
    lecturer_id INTEGER REFERENCES lecturers(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE enrollments (
    id SERIAL PRIMARY KEY,
    student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
    course_id INTEGER REFERENCES courses(id) ON DELETE CASCADE,
    enroll_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'completed', 'dropped')),
    grade VARCHAR(5) DEFAULT NULL,
    UNIQUE(student_id, course_id)
  );

  CREATE TABLE billing (
    id SERIAL PRIMARY KEY,
    student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
    enrollment_id INTEGER REFERENCES enrollments(id) ON DELETE CASCADE,
    amount NUMERIC(10, 2) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid', 'overdue')),
    due_date DATE NOT NULL DEFAULT (CURRENT_DATE + 30),
    paid_date TIMESTAMP DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`;

async function seed() {
  const client = await pool.connect();
  try {
    console.log('Dropping existing tables...');
    await client.query(dropTablesQuery);

    console.log('Creating tables...');
    await client.query(createTablesQuery);

    console.log('Seeding users...');
    const adminPass = hashPassword('admin123');
    const lecturerPass = hashPassword('lecturer123');
    const studentPass = hashPassword('student123');

    // Admin
    const adminRes = await client.query(
      `INSERT INTO users (username, password, email, role) VALUES ($1, $2, $3, $4) RETURNING id`,
      ['admin', adminPass, 'admin@university.edu', 'admin']
    );

    // Lecturer
    const lecturerUserRes = await client.query(
      `INSERT INTO users (username, password, email, role) VALUES ($1, $2, $3, $4) RETURNING id`,
      ['lecturer1', lecturerPass, 'turing@university.edu', 'lecturer']
    );
    const lecturerUserId = lecturerUserRes.rows[0].id;
    const lecturerRes = await client.query(
      `INSERT INTO lecturers (user_id, name, email, department) VALUES ($1, $2, $3, $4) RETURNING id`,
      [lecturerUserId, 'Dr. Alan Turing', 'turing@university.edu', 'Computer Science']
    );
    const lecturerId = lecturerRes.rows[0].id;

    // Student
    const studentUserRes = await client.query(
      `INSERT INTO users (username, password, email, role) VALUES ($1, $2, $3, $4) RETURNING id`,
      ['student1', studentPass, 'johndoe@university.edu', 'student']
    );
    const studentUserId = studentUserRes.rows[0].id;
    const studentRes = await client.query(
      `INSERT INTO students (user_id, name, email, major) VALUES ($1, $2, $3, $4) RETURNING id`,
      [studentUserId, 'John Doe', 'johndoe@university.edu', 'Computer Science']
    );
    const studentId = studentRes.rows[0].id;

    console.log('Seeding courses...');
    const cs101Res = await client.query(
      `INSERT INTO courses (code, name, description, credits, lecturer_id) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      ['CS101', 'Introduction to Computer Science', 'Learn basic concepts of programming, algorithms, and data representation.', 3, lecturerId]
    );
    const cs101Id = cs101Res.rows[0].id;

    const math101Res = await client.query(
      `INSERT INTO courses (code, name, description, credits, lecturer_id) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      ['MATH101', 'Calculus I', 'Limits, derivatives, and introduction to integration.', 4, lecturerId]
    );
    const math101Id = math101Res.rows[0].id;

    const cs102Res = await client.query(
      `INSERT INTO courses (code, name, description, credits, lecturer_id) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      ['CS102', 'Data Structures & Algorithms', 'Stacks, queues, trees, graphs, and sorting/searching algorithms.', 3, null]
    );
    const cs102Id = cs102Res.rows[0].id;

    console.log('Seeding enrollments...');
    const enroll1Res = await client.query(
      `INSERT INTO enrollments (student_id, course_id, grade, status) VALUES ($1, $2, $3, $4) RETURNING id`,
      [studentId, cs101Id, 'A', 'completed']
    );
    const enroll1Id = enroll1Res.rows[0].id;

    const enroll2Res = await client.query(
      `INSERT INTO enrollments (student_id, course_id, status) VALUES ($1, $2, $3) RETURNING id`,
      [studentId, math101Id, 'enrolled']
    );
    const enroll2Id = enroll2Res.rows[0].id;

    console.log('Seeding billing...');
    // CS101 billing (paid)
    await client.query(
      `INSERT INTO billing (student_id, enrollment_id, amount, description, status, paid_date) VALUES ($1, $2, $3, $4, $5, NOW())`,
      [studentId, enroll1Id, 900.00, 'Tuition fee for CS101 (3 Credits @ $300/credit)', 'paid']
    );
    // MATH101 billing (unpaid)
    await client.query(
      `INSERT INTO billing (student_id, enrollment_id, amount, description, status) VALUES ($1, $2, $3, $4, $5)`,
      [studentId, enroll2Id, 1200.00, 'Tuition fee for MATH101 (4 Credits @ $300/credit)', 'unpaid']
    );

    console.log('Seeding notifications...');
    await client.query(
      `INSERT INTO notifications (user_id, message) VALUES ($1, $2)`,
      [studentUserId, 'Welcome to UniManage! You have been successfully enrolled as a student.']
    );
    await client.query(
      `INSERT INTO notifications (user_id, message) VALUES ($1, $2)`,
      [studentUserId, 'New Invoice Issued: $1200.00 for MATH101 (Calculus I).']
    );

    console.log('Database successfully initialized and seeded!');
  } catch (err) {
    console.error('Error during database initialization:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
