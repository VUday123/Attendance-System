const express = require('express');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes below require a logged-in student
router.use(authenticate, authorize('student'));

// Helper: get the students.id row for the logged-in user
async function getStudentRow(userId) {
  const result = await pool.query('SELECT * FROM students WHERE user_id = $1', [userId]);
  return result.rows[0];
}

// GET /api/student/profile
router.get('/profile', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.id AS student_id, s.roll_no, u.name, u.email, c.name AS class_name, c.section
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN classes c ON c.id = s.class_id
       WHERE s.user_id = $1`,
      [req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Student profile not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching profile' });
  }
});

// GET /api/student/attendance - full attendance history + percentage
router.get('/attendance', async (req, res) => {
  try {
    const student = await getStudentRow(req.user.id);
    if (!student) return res.status(404).json({ error: 'Student profile not found' });

    const records = await pool.query(
      'SELECT date, status FROM attendance WHERE student_id = $1 ORDER BY date DESC',
      [student.id]
    );

    const summary = await pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'present') AS present_count,
         COUNT(*) AS total_marked,
         ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'present') / NULLIF(COUNT(*), 0), 1) AS attendance_percent
       FROM attendance WHERE student_id = $1`,
      [student.id]
    );

    res.json({ summary: summary.rows[0], records: records.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching attendance' });
  }
});

// GET /api/student/marks - all marks entries for the logged-in student
router.get('/marks', async (req, res) => {
  try {
    const student = await getStudentRow(req.user.id);
    if (!student) return res.status(404).json({ error: 'Student profile not found' });

    const result = await pool.query(
      `SELECT subject, exam_type, marks_obtained, max_marks, updated_at
       FROM marks WHERE student_id = $1 ORDER BY subject, exam_type`,
      [student.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching marks' });
  }
});

module.exports = router;
