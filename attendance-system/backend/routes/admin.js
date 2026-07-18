const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes below require a logged-in admin
router.use(authenticate, authorize('admin'));

/* ---------------------------- USERS ---------------------------- */

// POST /api/admin/users - create a teacher, student, or admin account
// Body: { name, email, password, role, classId?, rollNo? }  (classId/rollNo only used when role === 'student')
router.post('/users', async (req, res) => {
  const client = await pool.connect();
  try {
    const { name, email, password, role, classId, rollNo } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'name, email, password and role are required' });
    }
    if (!['admin', 'teacher', 'student'].includes(role)) {
      return res.status(400).json({ error: 'role must be admin, teacher or student' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    await client.query('BEGIN');

    const passwordHash = await bcrypt.hash(password, 10);
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id, name, email, role, created_at`,
      [name, email.toLowerCase(), passwordHash, role]
    );
    const user = userResult.rows[0];

    if (role === 'student') {
      await client.query(
        `INSERT INTO students (user_id, class_id, roll_no) VALUES ($1, $2, $3)`,
        [user.id, classId || null, rollNo || null]
      );
    }

    await client.query('COMMIT');
    res.status(201).json(user);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A user with that email already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error creating user' });
  } finally {
    client.release();
  }
});

// GET /api/admin/users?role=student|teacher|admin
router.get('/users', async (req, res) => {
  try {
    const { role } = req.query;
    const params = [];
    let query = `
      SELECT u.id AS user_id, u.name, u.email, u.role, u.is_active, u.created_at,
             s.id AS student_row_id, s.class_id, s.roll_no, c.name AS class_name, c.section
      FROM users u
      LEFT JOIN students s ON s.user_id = u.id
      LEFT JOIN classes c ON c.id = s.class_id
    `;
    if (role) {
      params.push(role);
      query += ' WHERE u.role = $1';
    }
    query += ' ORDER BY u.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching users' });
  }
});

// PUT /api/admin/users/:id - update name/email/role/active status
router.put('/users/:id', async (req, res) => {
  try {
    const { name, email, is_active } = req.body;
    const result = await pool.query(
      `UPDATE users SET
         name = COALESCE($1, name),
         email = COALESCE($2, email),
         is_active = COALESCE($3, is_active)
       WHERE id = $4
       RETURNING id, name, email, role, is_active`,
      [name, email ? email.toLowerCase() : null, is_active, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error updating user' });
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error deleting user' });
  }
});

// PUT /api/admin/students/:studentRowId/assign - assign/move a student to a class
// Body: { classId, rollNo? }
router.put('/students/:studentRowId/assign', async (req, res) => {
  try {
    const { classId, rollNo } = req.body;
    const result = await pool.query(
      `UPDATE students SET class_id = $1, roll_no = COALESCE($2, roll_no)
       WHERE id = $3 RETURNING *`,
      [classId, rollNo, req.params.studentRowId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Student not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error assigning student' });
  }
});

// GET /api/admin/students/:studentRowId/details - student profile with marks and attendance
router.get('/students/:studentRowId/details', async (req, res) => {
  try {
    const studentResult = await pool.query(
      `SELECT u.name, u.email, s.roll_no, c.name AS class_name, c.section
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN classes c ON c.id = s.class_id
       WHERE s.id = $1`,
      [req.params.studentRowId]
    );
    const student = studentResult.rows[0];
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const marksResult = await pool.query(
      `SELECT subject, exam_type, marks_obtained, max_marks, updated_at
       FROM marks WHERE student_id = $1 ORDER BY subject, exam_type`,
      [req.params.studentRowId]
    );

    const attendanceResult = await pool.query(
      `SELECT date, status FROM attendance WHERE student_id = $1 ORDER BY date DESC`,
      [req.params.studentRowId]
    );

    res.json({ student, marks: marksResult.rows, attendance: attendanceResult.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching student details' });
  }
});

/* ---------------------------- CLASSES ---------------------------- */

// POST /api/admin/classes - create a class and optionally assign a teacher
// Body: { name, section?, teacherId? }
router.post('/classes', async (req, res) => {
  try {
    const { name, section, teacherId } = req.body;
    if (!name) return res.status(400).json({ error: 'Class name is required' });

    const result = await pool.query(
      `INSERT INTO classes (name, section, teacher_id) VALUES ($1, $2, $3) RETURNING *`,
      [name, section || null, teacherId || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A class with that name/section already exists' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error creating class' });
  }
});

// GET /api/admin/classes
router.get('/classes', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT c.*, u.name AS teacher_name,
             (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS student_count
      FROM classes c
      LEFT JOIN users u ON u.id = c.teacher_id
      ORDER BY c.created_at DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching classes' });
  }
});

// PUT /api/admin/classes/:id - update class name/section/teacher
router.put('/classes/:id', async (req, res) => {
  try {
    const { name, section, teacherId } = req.body;
    const result = await pool.query(
      `UPDATE classes SET
         name = COALESCE($1, name),
         section = COALESCE($2, section),
         teacher_id = COALESCE($3, teacher_id)
       WHERE id = $4 RETURNING *`,
      [name, section, teacherId, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Class not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error updating class' });
  }
});

// DELETE /api/admin/classes/:id
router.delete('/classes/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM classes WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Class not found' });
    res.json({ message: 'Class deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error deleting class' });
  }
});

// GET /api/admin/marks - view all student marks
router.get('/marks', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.id, u.name AS student_name, s.roll_no, c.name AS class_name, c.section,
              m.subject, m.exam_type, m.marks_obtained, m.max_marks, m.updated_at
       FROM marks m
       JOIN students s ON s.id = m.student_id
       JOIN users u ON u.id = s.user_id
       LEFT JOIN classes c ON c.id = m.class_id
       ORDER BY u.name, m.subject, m.exam_type`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching marks' });
  }
});

// POST /api/admin/marks/generate-default - create default marks for students with missing marks
router.post('/marks/generate-default', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const requiredSubjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English'];
    const examType = 'Term 1';

    const studentsResult = await client.query('SELECT id, class_id FROM students');
    let insertedRows = 0;

    for (const student of studentsResult.rows) {
      if (!student.class_id) continue;
      const existing = await client.query(
        'SELECT subject FROM marks WHERE student_id = $1 AND exam_type = $2',
        [student.id, examType]
      );
      const existingSubjects = new Set(existing.rows.map((row) => row.subject));

      for (const subject of requiredSubjects) {
        if (existingSubjects.has(subject)) continue;
        const marksObtained = 60 + Math.floor(Math.random() * 36);
        await client.query(
          `INSERT INTO marks (student_id, class_id, subject, exam_type, marks_obtained, max_marks, updated_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (student_id, subject, exam_type) DO NOTHING`,
          [student.id, student.class_id, subject, examType, marksObtained, 100, req.user.id]
        );
        insertedRows += 1;
      }
    }

    await client.query('COMMIT');
    res.json({ message: 'Default marks generated.', insertedRows, subjectsPerStudent: requiredSubjects.length });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error generating default marks' });
  } finally {
    client.release();
  }
});

module.exports = router;
