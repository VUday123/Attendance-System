const express = require('express');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All routes below require a logged-in teacher
router.use(authenticate, authorize('teacher'));

// Helper: confirm the class belongs to the logged-in teacher
async function assertOwnsClass(teacherId, classId) {
  const result = await pool.query('SELECT id FROM classes WHERE id = $1 AND teacher_id = $2', [
    classId,
    teacherId,
  ]);
  return !!result.rows[0];
}

async function assertOwnsStudent(teacherId, studentId) {
  const result = await pool.query(
    `SELECT s.id FROM students s
     JOIN classes c ON c.id = s.class_id
     WHERE s.id = $1 AND c.teacher_id = $2`,
    [studentId, teacherId]
  );
  return !!result.rows[0];
}

// GET /api/teacher/classes - classes assigned to the logged-in teacher
router.get('/classes', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS student_count
       FROM classes c WHERE c.teacher_id = $1 ORDER BY c.name`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching classes' });
  }
});

// GET /api/teacher/classes/:classId/students
router.get('/classes/:classId/students', async (req, res) => {
  try {
    const owns = await assertOwnsClass(req.user.id, req.params.classId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this class' });

    const result = await pool.query(
      `SELECT s.id AS student_id, s.roll_no, u.name, u.email
       FROM students s JOIN users u ON u.id = s.user_id
       WHERE s.class_id = $1 ORDER BY s.roll_no NULLS LAST, u.name`,
      [req.params.classId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching students' });
  }
});

// GET /api/teacher/students/:studentId/details - profile, marks, and attendance for a student in your class
router.get('/students/:studentId/details', async (req, res) => {
  try {
    const owns = await assertOwnsStudent(req.user.id, req.params.studentId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this student' });

    const studentResult = await pool.query(
      `SELECT u.name, u.email, s.roll_no, c.name AS class_name, c.section
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN classes c ON c.id = s.class_id
       WHERE s.id = $1`,
      [req.params.studentId]
    );
    const student = studentResult.rows[0];
    if (!student) return res.status(404).json({ error: 'Student not found' });

    const marksResult = await pool.query(
      `SELECT subject, exam_type, marks_obtained, max_marks, updated_at
       FROM marks WHERE student_id = $1 ORDER BY subject, exam_type`,
      [req.params.studentId]
    );

    const attendanceResult = await pool.query(
      `SELECT date, status FROM attendance WHERE student_id = $1 ORDER BY date DESC`,
      [req.params.studentId]
    );

    res.json({ student, marks: marksResult.rows, attendance: attendanceResult.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching student details' });
  }
});

/* ---------------------------- ATTENDANCE ---------------------------- */

// POST /api/teacher/attendance - mark/update attendance for a class on a date
// Body: { classId, date: 'YYYY-MM-DD', records: [{ studentId, status }] }
router.post('/attendance', async (req, res) => {
  const client = await pool.connect();
  try {
    const { classId, date, records } = req.body;
    if (!classId || !date || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'classId, date and records[] are required' });
    }

    const owns = await assertOwnsClass(req.user.id, classId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this class' });

    const validStatuses = ['present', 'absent', 'late'];
    for (const r of records) {
      if (!r.studentId || !validStatuses.includes(r.status)) {
        return res.status(400).json({ error: 'Each record needs a valid studentId and status' });
      }
    }

    await client.query('BEGIN');
    for (const r of records) {
      await client.query(
        `INSERT INTO attendance (student_id, class_id, date, status, marked_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (student_id, date)
         DO UPDATE SET status = EXCLUDED.status, marked_by = EXCLUDED.marked_by`,
        [r.studentId, classId, date, r.status, req.user.id]
      );
    }
    await client.query('COMMIT');

    res.json({ message: `Attendance saved for ${records.length} student(s) on ${date}` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Server error saving attendance' });
  } finally {
    client.release();
  }
});

// GET /api/teacher/attendance/:classId/summary - attendance % per student for a class
// NOTE: declared BEFORE '/attendance/:classId/:date' so Express doesn't treat
// the literal path segment "summary" as a :date parameter.
router.get('/attendance/:classId/summary', async (req, res) => {
  try {
    const { classId } = req.params;
    const owns = await assertOwnsClass(req.user.id, classId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this class' });

    const result = await pool.query(
      `SELECT s.id AS student_id, u.name, s.roll_no,
              COUNT(a.id) FILTER (WHERE a.status = 'present') AS present_count,
              COUNT(a.id) AS total_marked,
              ROUND(
                100.0 * COUNT(a.id) FILTER (WHERE a.status = 'present') / NULLIF(COUNT(a.id), 0), 1
              ) AS attendance_percent
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN attendance a ON a.student_id = s.id
       WHERE s.class_id = $1
       GROUP BY s.id, u.name, s.roll_no
       ORDER BY s.roll_no NULLS LAST, u.name`,
      [classId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching attendance summary' });
  }
});

// GET /api/teacher/attendance/:classId/:date - existing attendance for a specific date
router.get('/attendance/:classId/:date', async (req, res) => {
  try {
    const { classId, date } = req.params;
    const owns = await assertOwnsClass(req.user.id, classId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this class' });

    const result = await pool.query(
      `SELECT s.id AS student_id, u.name, s.roll_no, a.status
       FROM students s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN attendance a ON a.student_id = s.id AND a.date = $2
       WHERE s.class_id = $1 ORDER BY s.roll_no NULLS LAST, u.name`,
      [classId, date]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching attendance' });
  }
});

/* ------------------------------- MARKS ------------------------------- */

// POST /api/teacher/marks - add or update a mark entry
// Body: { studentId, classId, subject, examType, marksObtained, maxMarks }
router.post('/marks', async (req, res) => {
  try {
    const { studentId, classId, subject, examType, marksObtained, maxMarks } = req.body;
    if (!studentId || !classId || !subject || !examType || marksObtained == null || maxMarks == null) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (Number(marksObtained) > Number(maxMarks)) {
      return res.status(400).json({ error: 'marksObtained cannot exceed maxMarks' });
    }

    const owns = await assertOwnsClass(req.user.id, classId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this class' });

    const result = await pool.query(
      `INSERT INTO marks (student_id, class_id, subject, exam_type, marks_obtained, max_marks, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (student_id, subject, exam_type)
       DO UPDATE SET marks_obtained = EXCLUDED.marks_obtained,
                     max_marks = EXCLUDED.max_marks,
                     updated_by = EXCLUDED.updated_by,
                     updated_at = NOW()
       RETURNING *`,
      [studentId, classId, subject, examType, marksObtained, maxMarks, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error saving marks' });
  }
});

// GET /api/teacher/marks/:classId - all marks for a class
router.get('/marks/:classId', async (req, res) => {
  try {
    const owns = await assertOwnsClass(req.user.id, req.params.classId);
    if (!owns) return res.status(403).json({ error: 'You do not teach this class' });

    const result = await pool.query(
      `SELECT m.*, u.name, s.roll_no
       FROM marks m
       JOIN students s ON s.id = m.student_id
       JOIN users u ON u.id = s.user_id
       WHERE m.class_id = $1
       ORDER BY u.name, m.subject, m.exam_type`,
      [req.params.classId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error fetching marks' });
  }
});

module.exports = router;
