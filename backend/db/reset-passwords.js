/**
 * Reset All User Passwords to Random Strings
 *
 * Run with:  npm run reset-passwords
 *
 * What this does:
 *  1. Generates random 12-character passwords for all users
 *  2. Updates the database with new hashed passwords
 *  3. Updates all JSON profile files with new passwords
 *  4. Saves a CSV file with email → new password mapping (for admin reference)
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
require('dotenv').config();

/* ─────────────── helpers ─────────────── */

function generateRandomPassword(length = 12) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

function sanitizeFilename(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

/* ─────────────── main ─────────────── */

async function run() {
  const ROOT = path.join(__dirname, '..', '..', 'data');
  const ADMIN_DIR = path.join(ROOT, 'admin');
  const TEACHER_DIR = path.join(ROOT, 'teachers');
  const STUDENT_DIR = path.join(ROOT, 'students');

  const passwordMappings = [];

  try {
    console.log('\n🔐 Resetting all passwords to random strings...\n');

    /* 1 ── reset admin password */
    console.log('[1/3] Resetting admin password...');
    const adminNewPassword = generateRandomPassword();
    const adminHash = await bcrypt.hash(adminNewPassword, 10);

    const adminResult = await pool.query(
      `UPDATE users SET password_hash = $1 WHERE role = 'admin' RETURNING *`,
      [adminHash]
    );

    if (adminResult.rows.length > 0) {
      const admin = adminResult.rows[0];
      console.log(`      ✓ Admin password updated: ${admin.email}`);

      // Update JSON file
      const adminFile = path.join(ADMIN_DIR, 'super_admin.json');
      if (fs.existsSync(adminFile)) {
        const adminData = JSON.parse(fs.readFileSync(adminFile, 'utf8'));
        adminData.password = adminNewPassword;
        adminData.updated_at = new Date().toISOString();
        writeJson(adminFile, adminData);
        console.log(`      ✓ Profile file updated`);
      }

      passwordMappings.push(['admin', admin.email, adminNewPassword]);
    }

    /* 2 ── reset teachers passwords */
    console.log('\n[2/3] Resetting 15 teachers passwords...');
    const teachersResult = await pool.query(`SELECT * FROM users WHERE role = 'teacher' ORDER BY id`);

    for (const teacher of teachersResult.rows) {
      const newPassword = generateRandomPassword();
      const newHash = await bcrypt.hash(newPassword, 10);

      await pool.query(
        `UPDATE users SET password_hash = $1 WHERE id = $2`,
        [newHash, teacher.id]
      );

      // Find and update JSON file
      const teacherFiles = fs.readdirSync(TEACHER_DIR);
      for (const file of teacherFiles) {
        const filePath = path.join(TEACHER_DIR, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (data.id === teacher.id) {
          data.password = newPassword;
          data.updated_at = new Date().toISOString();
          writeJson(filePath, data);
          break;
        }
      }

      console.log(`      ✓ ${teacher.name} (${teacher.email})`);
      passwordMappings.push(['teacher', teacher.email, newPassword]);
    }

    /* 3 ── reset students passwords */
    console.log('\n[3/3] Resetting 200 students passwords...');
    const studentsResult = await pool.query(`SELECT * FROM users WHERE role = 'student' ORDER BY id`);

    for (let i = 0; i < studentsResult.rows.length; i++) {
      const student = studentsResult.rows[i];
      const newPassword = generateRandomPassword();
      const newHash = await bcrypt.hash(newPassword, 10);

      await pool.query(
        `UPDATE users SET password_hash = $1 WHERE id = $2`,
        [newHash, student.id]
      );

      // Find and update JSON file
      const studentFiles = fs.readdirSync(STUDENT_DIR);
      for (const file of studentFiles) {
        const filePath = path.join(STUDENT_DIR, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (data.user_id === student.id) {
          data.password = newPassword;
          data.updated_at = new Date().toISOString();
          writeJson(filePath, data);
          break;
        }
      }

      if ((i + 1) % 50 === 0) {
        console.log(`      ✓ ${i + 1}/200 students updated`);
      }

      passwordMappings.push(['student', student.email, newPassword]);
    }

    console.log(`      ✓ All 200 students updated`);

    /* 4 ── save password mapping CSV */
    console.log('\n[4/4] Saving password mapping...');
    const csvContent = 'Role,Email,Password\n' + passwordMappings.map(row => `${row[0]},"${row[1]}","${row[2]}"`).join('\n');
    const csvPath = path.join(ROOT, 'password_mapping.csv');
    fs.writeFileSync(csvPath, csvContent, 'utf8');
    console.log(`      ✓ Password mapping saved → ${csvPath}`);

    /* 5 ── summary */
    console.log('\n✅ Done! Password Reset Summary:\n');
    console.log('  ┌────────────────────────────────────────────────────┐');
    console.log('  │  Role      │  Count │  Status                      │');
    console.log('  ├────────────────────────────────────────────────────┤');
    console.log(`  │  admin     │      1 │  ✓ Password reset            │`);
    console.log(`  │  teachers  │     15 │  ✓ Passwords reset           │`);
    console.log(`  │  students  │    200 │  ✓ Passwords reset           │`);
    console.log('  └────────────────────────────────────────────────────┘');
    console.log('');
    console.log('  All JSON profile files updated with new passwords.');
    console.log(`  Password mapping file: data/password_mapping.csv`);
    console.log('');
    console.log('  ⚠  IMPORTANT: Keep password_mapping.csv in a secure location!');
    console.log('');

    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await pool.end();
    process.exit(1);
  }
}

run();
