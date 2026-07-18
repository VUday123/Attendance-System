const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
require('dotenv').config();

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomStatus() {
  const value = Math.random();
  if (value < 0.75) return 'present';
  if (value < 0.9) return 'late';
  return 'absent';
}

function generateSchoolDays(startDate, count) {
  const dates = [];
  const current = new Date(startDate);
  while (dates.length < count) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) {
      dates.push(current.toISOString().slice(0, 10));
    }
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function run() {
  console.log('Starting student data population...');

  const subjects = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English'];
  const examType = 'Term 1';
  const attendanceDates = generateSchoolDays('2026-01-10', 20);
  const dataDir = path.join(__dirname, '..', '..', 'data', 'students');

  const adminResult = await pool.query("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1");
  const updaterId = adminResult.rows[0] ? adminResult.rows[0].id : null;

  const studentsResult = await pool.query('SELECT id, user_id, class_id, roll_no FROM students');
  if (studentsResult.rows.length === 0) {
    throw new Error('No students found in the database. Seed the data first.');
  }

  console.log(`Found ${studentsResult.rows.length} students.`);

  await pool.query('BEGIN');

  for (const student of studentsResult.rows) {
    if (!student.class_id) continue;

    for (const subject of subjects) {
      const marksObtained = randomInt(60, 95);
      const maxMarks = 100;
      await pool.query(
        `INSERT INTO marks (student_id, class_id, subject, exam_type, marks_obtained, max_marks, updated_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (student_id, subject, exam_type)
         DO UPDATE SET marks_obtained = EXCLUDED.marks_obtained,
                       max_marks = EXCLUDED.max_marks,
                       updated_by = EXCLUDED.updated_by,
                       updated_at = NOW()`,
        [student.id, student.class_id, subject, examType, marksObtained, maxMarks, updaterId]
      );
    }

    for (const date of attendanceDates) {
      const status = randomStatus();
      await pool.query(
        `INSERT INTO attendance (student_id, class_id, date, status, marked_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (student_id, date)
         DO UPDATE SET status = EXCLUDED.status, marked_by = EXCLUDED.marked_by, created_at = NOW()`,
        [student.id, student.class_id, date, status, updaterId]
      );
    }
  }

  await pool.query('COMMIT');
  console.log('Database marks and attendance generation complete.');

  if (fs.existsSync(dataDir)) {
    console.log('Updating student JSON files in data/students...');
    const studentFiles = fs.readdirSync(dataDir).filter((file) => file.endsWith('.json'));
    const marksResult = await pool.query('SELECT * FROM marks');
    const attendanceResult = await pool.query('SELECT * FROM attendance');

    const marksByStudent = {};
    const attendanceByStudent = {};

    for (const mark of marksResult.rows) {
      marksByStudent[mark.student_id] = marksByStudent[mark.student_id] || [];
      marksByStudent[mark.student_id].push({
        subject: mark.subject,
        exam_type: mark.exam_type,
        marks_obtained: Number(mark.marks_obtained),
        max_marks: Number(mark.max_marks),
        updated_at: mark.updated_at,
      });
    }

    for (const attendanceRow of attendanceResult.rows) {
      attendanceByStudent[attendanceRow.student_id] = attendanceByStudent[attendanceRow.student_id] || [];
      attendanceByStudent[attendanceRow.student_id].push({
        date: attendanceRow.date.toISOString().slice(0, 10),
        status: attendanceRow.status,
        marked_by: attendanceRow.marked_by,
      });
    }

    for (const fileName of studentFiles) {
      const filePath = path.join(dataDir, fileName);
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const studentData = JSON.parse(raw);
        const studentId = studentData.student_db_id;
        if (!studentId) continue;

        studentData.marks = marksByStudent[studentId] || [];
        studentData.attendance = attendanceByStudent[studentId] || [];
        writeJson(filePath, studentData);
      } catch (err) {
        console.error(`Failed to update ${fileName}:`, err.message);
      }
    }
    console.log('Student JSON files updated.');
  } else {
    console.log('No student JSON directory found, skipping JSON updates.');
  }

  await pool.end();
  console.log('Done.');
}

run().catch(async (err) => {
  console.error('Error:', err.message);
  try {
    await pool.query('ROLLBACK');
  } catch (_) {}
  await pool.end();
  process.exit(1);
});
