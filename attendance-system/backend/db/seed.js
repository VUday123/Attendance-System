/**
 * Attendance System — Full Seed Script
 *
 * Run with:  npm run seed
 *
 * What this does:
 *  1. Applies schema.sql (CREATE TABLE IF NOT EXISTS — safe to re-run)
 *  2. Creates 1 admin, 15 subject-teachers, 10 classes, 200 students
 *  3. Assigns teachers to classes, students spread evenly across classes
 *  4. Writes individual JSON profile files to:
 *       data/admin/         — one file per admin
 *       data/teachers/      — one file per teacher
 *       data/students/      — one file per student
 */

const fs   = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool   = require('../config/db');
require('dotenv').config();

/* ─────────────── helpers ─────────────── */

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function sanitizeFilename(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

/* ─────────────── data definitions ─────────────── */

const SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'History',
  'Geography',
  'Computer Science',
  'Economics',
  'Political Science',
  'Physical Education',
  'Art & Design',
  'Music',
  'Hindi',
  'Environmental Science',
];

const TEACHERS = [
  { name: 'Mr. Rajesh Kumar',    email: 'rajesh.kumar@school.com',    subject: 'Mathematics'          },
  { name: 'Ms. Priya Sharma',    email: 'priya.sharma@school.com',    subject: 'Physics'              },
  { name: 'Mr. Amit Singh',      email: 'amit.singh@school.com',      subject: 'Chemistry'            },
  { name: 'Ms. Sunita Verma',    email: 'sunita.verma@school.com',    subject: 'Biology'              },
  { name: 'Mr. Deepak Mehta',    email: 'deepak.mehta@school.com',    subject: 'English'              },
  { name: 'Ms. Kavita Rao',      email: 'kavita.rao@school.com',      subject: 'History'              },
  { name: 'Mr. Suresh Patil',    email: 'suresh.patil@school.com',    subject: 'Geography'            },
  { name: 'Ms. Nisha Gupta',     email: 'nisha.gupta@school.com',     subject: 'Computer Science'     },
  { name: 'Mr. Vijay Bhat',      email: 'vijay.bhat@school.com',      subject: 'Economics'            },
  { name: 'Ms. Anita Nair',      email: 'anita.nair@school.com',      subject: 'Political Science'    },
  { name: 'Mr. Ramesh Yadav',    email: 'ramesh.yadav@school.com',    subject: 'Physical Education'   },
  { name: 'Ms. Pooja Iyer',      email: 'pooja.iyer@school.com',      subject: 'Art & Design'         },
  { name: 'Mr. Kiran Desai',     email: 'kiran.desai@school.com',     subject: 'Music'                },
  { name: 'Ms. Rekha Joshi',     email: 'rekha.joshi@school.com',     subject: 'Hindi'                },
  { name: 'Mr. Anil Tiwari',     email: 'anil.tiwari@school.com',     subject: 'Environmental Science'},
];

// 10 classes — two sections for each grade 9 & 10, one section each for 11 & 12
const CLASSES = [
  { name: 'Grade 9',  section: 'A' },
  { name: 'Grade 9',  section: 'B' },
  { name: 'Grade 9',  section: 'C' },
  { name: 'Grade 9',  section: 'D' },
  { name: 'Grade 10', section: 'A' },
  { name: 'Grade 10', section: 'B' },
  { name: 'Grade 10', section: 'C' },
  { name: 'Grade 10', section: 'D' },
  { name: 'Grade 11', section: 'A' },
  { name: 'Grade 12', section: 'A' },
];

// 200 student names (first + last combos)
const FIRST_NAMES = [
  'Aarav','Aditi','Akash','Akriti','Amit','Amita','Ananya','Anil','Anjali','Ankur',
  'Anshul','Anu','Aparna','Arjun','Arnav','Asha','Ashish','Ashok','Ayaan','Ayesha',
  'Bhavesh','Deepa','Deepak','Dev','Dhruv','Divya','Gaurav','Geeta','Harsh','Harsha',
  'Himani','Hitesh','Ishaan','Isha','Jatin','Jyoti','Kabir','Karan','Kavya','Kirti',
  'Komal','Krishna','Kunal','Lalit','Lata','Lavanya','Lokesh','Madhav','Manish','Meera',
  'Mihir','Mira','Mohit','Monika','Mukesh','Naman','Neha','Nikhil','Nikita','Nilesh',
  'Nisha','Nishant','Om','Pallavi','Pankaj','Payal','Piyush','Pooja','Pranav','Prateek',
  'Pratik','Preeti','Priya','Priyansh','Pulkit','Rahul','Raj','Rajat','Rakesh','Ranjit',
  'Ravi','Rhea','Riddhi','Ritesh','Rohit','Roshan','Ruchi','Sachin','Sahil','Saksham',
  'Saloni','Sanjay','Sanskriti','Santosh','Sarika','Sarthak','Saurabh','Seema','Shikha','Shivam',
  'Shreya','Shubham','Sneha','Sonam','Sourabh','Sumit','Sunidhi','Suraj','Surya','Swati',
  'Tanishq','Tanvi','Tarun','Tanya','Tushar','Udit','Uma','Utkarsh','Vaibhav','Vansh',
  'Varsha','Vedant','Vikas','Virat','Vishal','Vivek','Yash','Yashasvi','Yogesh','Zara',
];
const LAST_NAMES = [
  'Agarwal','Bansal','Bhat','Chaudhary','Desai','Dubey','Ghosh','Gupta','Iyer','Jain',
  'Joshi','Kapoor','Kaur','Khan','Kumar','Malhotra','Mehta','Mishra','Nair','Naik',
  'Patel','Patil','Pillai','Rao','Reddy','Sahay','Saxena','Shah','Sharma','Shukla',
  'Singh','Sinha','Srivastava','Tiwari','Trivedi','Upadhyay','Varma','Yadav',
];

function generateStudents(count) {
  const used = new Set();
  const students = [];
  let idx = 0;

  while (students.length < count) {
    const first = FIRST_NAMES[idx % FIRST_NAMES.length];
    const last  = LAST_NAMES[Math.floor(idx / FIRST_NAMES.length) % LAST_NAMES.length];
    const num   = Math.floor(idx / (FIRST_NAMES.length * LAST_NAMES.length));

    const name  = num > 0 ? `${first} ${last} ${num + 1}` : `${first} ${last}`;
    const email = `${sanitizeFilename(first)}.${sanitizeFilename(last)}${num > 0 ? num + 1 : ''}@student.school.com`;

    if (!used.has(email)) {
      used.add(email);
      students.push({ name, email });
    }
    idx++;
  }
  return students;
}

/* ─────────────── main ─────────────── */

async function run() {
  const ROOT = path.join(__dirname, '..', '..', 'data');
  const ADMIN_DIR   = path.join(ROOT, 'admin');
  const TEACHER_DIR = path.join(ROOT, 'teachers');
  const STUDENT_DIR = path.join(ROOT, 'students');

  ensureDir(ADMIN_DIR);
  ensureDir(TEACHER_DIR);
  ensureDir(STUDENT_DIR);

  /* 1 ── apply schema */
  console.log('\n[1/6] Applying schema...');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('      Schema ready.');

  /* 2 ── admin */
  console.log('\n[2/6] Setting up admin account...');
  const adminName     = process.env.ADMIN_NAME     || 'Super Admin';
  const adminEmail    = (process.env.ADMIN_EMAIL    || 'admin@school.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD  || 'Admin@123';

  let adminUser;
  const existingAdmin = await pool.query("SELECT * FROM users WHERE role = 'admin' LIMIT 1");

  if (existingAdmin.rows.length > 0) {
    adminUser = existingAdmin.rows[0];
    console.log(`      Admin already exists: ${adminUser.email}`);
  } else {
    const hash = await bcrypt.hash(adminPassword, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin') RETURNING *`,
      [adminName, adminEmail, hash]
    );
    adminUser = result.rows[0];
    console.log(`      Admin created: ${adminEmail} / ${adminPassword}`);
  }

  // write admin JSON file
  const adminFile = path.join(ADMIN_DIR, `${sanitizeFilename(adminUser.name)}.json`);
  writeJson(adminFile, {
    id:         adminUser.id,
    name:       adminUser.name,
    email:      adminUser.email,
    role:       'admin',
    password:   adminPassword,
    is_active:  adminUser.is_active,
    created_at: adminUser.created_at,
    note:       'Change this password immediately after first login.',
  });
  console.log(`      Profile saved → data/admin/${path.basename(adminFile)}`);

  /* 3 ── teachers */
  console.log('\n[3/6] Creating 15 teachers...');
  const teacherDefaultPassword = 'Teacher@123';
  const teacherHash = await bcrypt.hash(teacherDefaultPassword, 10);

  const createdTeachers = [];
  for (const t of TEACHERS) {
    const existing = await pool.query('SELECT * FROM users WHERE email = $1', [t.email]);
    let teacherUser;

    if (existing.rows.length > 0) {
      teacherUser = existing.rows[0];
      process.stdout.write(`      (exists) ${t.name}\n`);
    } else {
      const result = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'teacher') RETURNING *`,
        [t.name, t.email, teacherHash]
      );
      teacherUser = result.rows[0];
      process.stdout.write(`      + ${t.name}\n`);
    }

    createdTeachers.push({ ...teacherUser, subject: t.subject });

    // write individual JSON file
    const fname = `${sanitizeFilename(t.name)}.json`;
    writeJson(path.join(TEACHER_DIR, fname), {
      id:         teacherUser.id,
      name:       teacherUser.name,
      email:      teacherUser.email,
      role:       'teacher',
      subject:    t.subject,
      password:   teacherDefaultPassword,
      is_active:  teacherUser.is_active,
      created_at: teacherUser.created_at,
      note:       'Change this password after first login.',
    });
  }
  console.log(`      All teacher profiles saved → data/teachers/`);

  /* 4 ── classes */
  console.log('\n[4/6] Creating 10 classes and assigning teachers...');
  const createdClasses = [];

  for (let i = 0; i < CLASSES.length; i++) {
    const cls = CLASSES[i];
    // Assign teacher in round-robin (teachers rotate across classes)
    const teacherId = createdTeachers[i % createdTeachers.length].id;

    const existing = await pool.query(
      'SELECT * FROM classes WHERE name = $1 AND section = $2',
      [cls.name, cls.section]
    );

    let classRow;
    if (existing.rows.length > 0) {
      classRow = existing.rows[0];
      // Update teacher assignment in case it changed
      await pool.query('UPDATE classes SET teacher_id = $1 WHERE id = $2', [teacherId, classRow.id]);
      classRow.teacher_id = teacherId;
      process.stdout.write(`      (exists) ${cls.name} - ${cls.section}\n`);
    } else {
      const result = await pool.query(
        `INSERT INTO classes (name, section, teacher_id) VALUES ($1, $2, $3) RETURNING *`,
        [cls.name, cls.section, teacherId]
      );
      classRow = result.rows[0];
      process.stdout.write(`      + ${cls.name} - ${cls.section}\n`);
    }
    createdClasses.push(classRow);
  }

  /* 5 ── students */
  console.log('\n[5/6] Creating 200 students...');
  const studentDefaultPassword = 'Student@123';
  const studentHash = await bcrypt.hash(studentDefaultPassword, 10);

  const studentList = generateStudents(200);
  const STUDENTS_PER_CLASS = Math.ceil(200 / createdClasses.length); // 20 per class

  let studentCount = 0;
  for (let i = 0; i < studentList.length; i++) {
    const s = studentList[i];
    const classRow = createdClasses[Math.floor(i / STUDENTS_PER_CLASS)];
    const rollNo   = `${(i % STUDENTS_PER_CLASS) + 1}`.padStart(3, '0');

    const existing = await pool.query('SELECT * FROM users WHERE email = $1', [s.email]);
    let userRow;

    if (existing.rows.length > 0) {
      userRow = existing.rows[0];
    } else {
      const result = await pool.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'student') RETURNING *`,
        [s.name, s.email, studentHash]
      );
      userRow = result.rows[0];
      studentCount++;
    }

    // ensure students row exists
    const existingStudent = await pool.query('SELECT * FROM students WHERE user_id = $1', [userRow.id]);
    let studentRow;
    if (existingStudent.rows.length > 0) {
      studentRow = existingStudent.rows[0];
      await pool.query(
        'UPDATE students SET class_id = $1, roll_no = $2 WHERE id = $3',
        [classRow.id, rollNo, studentRow.id]
      );
      studentRow = { ...studentRow, class_id: classRow.id, roll_no: rollNo };
    } else {
      const result = await pool.query(
        `INSERT INTO students (user_id, class_id, roll_no) VALUES ($1, $2, $3) RETURNING *`,
        [userRow.id, classRow.id, rollNo]
      );
      studentRow = result.rows[0];
    }

    // write individual JSON file
    const fname = `${sanitizeFilename(s.name)}_${rollNo}.json`;
    writeJson(path.join(STUDENT_DIR, fname), {
      student_db_id: studentRow.id,
      user_id:       userRow.id,
      name:          userRow.name,
      email:         userRow.email,
      role:          'student',
      roll_no:       rollNo,
      class: {
        id:      classRow.id,
        name:    classRow.name,
        section: classRow.section,
      },
      password:   studentDefaultPassword,
      is_active:  userRow.is_active,
      created_at: userRow.created_at,
      note:       'Change this password after first login.',
    });
  }

  console.log(`      ${studentCount} new students inserted (skipped existing).`);
  console.log(`      All student profiles saved → data/students/`);

  /* 6 ── summary */
  console.log('\n[6/6] Done! Summary:');
  console.log('');
  console.log('  ┌─────────────────────────────────────────────────────────┐');
  console.log('  │  Role      │  Count │  Default Password                 │');
  console.log('  ├─────────────────────────────────────────────────────────┤');
  console.log(`  │  admin     │      1 │  Admin@123                        │`);
  console.log(`  │  teachers  │     15 │  Teacher@123                      │`);
  console.log(`  │  students  │    200 │  Student@123                      │`);
  console.log('  └─────────────────────────────────────────────────────────┘');
  console.log('');
  console.log('  Data files written to:');
  console.log('    data/admin/     — 1 JSON file');
  console.log('    data/teachers/  — 15 JSON files');
  console.log('    data/students/  — 200 JSON files');
  console.log('');
  console.log('  ⚠  IMPORTANT: All passwords above are defaults.');
  console.log('     Please change them immediately after first login.');
  console.log('');
  console.log(`  Server URL: http://localhost:${process.env.PORT || 5000}`);
  console.log('');

  await pool.end();
}

run().catch((err) => {
  console.error('\n❌ Seed failed:', err.message);
  console.error(err);
  process.exit(1);
});
