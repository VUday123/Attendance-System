# Attendance System — Setup Guide

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or later
- [PostgreSQL](https://www.postgresql.org/) v14 or later (running locally)

---

## Step 1 — Create the PostgreSQL Database

Open **psql** or **pgAdmin** and run:

```sql
CREATE DATABASE attendance_system;
```

---

## Step 2 — Configure Environment Variables

The file `backend/.env` is already created with these defaults:

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=attendance_system
DB_USER=postgres
DB_PASSWORD=postgres
```

If your PostgreSQL password is different, open `backend/.env` and update `DB_PASSWORD`.

---

## Step 3 — Install Dependencies

```bash
cd backend
npm install
```

---

## Step 4 — Seed the Database

This creates all tables, then inserts 1 admin + 15 teachers + 200 students, and writes
individual JSON profile files for each user.

```bash
npm run seed
```

Expected output:
```
[1/6] Applying schema...
[2/6] Setting up admin account...
[3/6] Creating 15 teachers...
[4/6] Creating 10 classes and assigning teachers...
[5/6] Creating 200 students...
[6/6] Done!
```

After seeding, you'll find profile files at:

```
data/
  admin/          ← 1 JSON file (admin profile)
  teachers/       ← 15 JSON files (one per teacher)
  students/       ← 200 JSON files (one per student)
```

---

## Step 5 — Start the Server

```bash
npm start
```

Then open your browser at: **http://localhost:5000**

---

## Default Login Credentials

| Role    | Email                        | Password     |
|---------|------------------------------|--------------|
| Admin   | admin@school.com             | Admin@123    |
| Teacher | rajesh.kumar@school.com      | Teacher@123  |
| Teacher | priya.sharma@school.com      | Teacher@123  |
| Student | aarav.agarwal@student.school.com | Student@123 |

> All other teachers use `Teacher@123` and all students use `Student@123`.
> **Change passwords after first login** using Change Password.

---

## All 15 Teachers and Their Subjects

| Name                   | Email                             | Subject               |
|------------------------|-----------------------------------|-----------------------|
| Mr. Rajesh Kumar       | rajesh.kumar@school.com           | Mathematics           |
| Ms. Priya Sharma       | priya.sharma@school.com           | Physics               |
| Mr. Amit Singh         | amit.singh@school.com             | Chemistry             |
| Ms. Sunita Verma       | sunita.verma@school.com           | Biology               |
| Mr. Deepak Mehta       | deepak.mehta@school.com           | English               |
| Ms. Kavita Rao         | kavita.rao@school.com             | History               |
| Mr. Suresh Patil       | suresh.patil@school.com           | Geography             |
| Ms. Nisha Gupta        | nisha.gupta@school.com            | Computer Science      |
| Mr. Vijay Bhat         | vijay.bhat@school.com             | Economics             |
| Ms. Anita Nair         | anita.nair@school.com             | Political Science     |
| Mr. Ramesh Yadav       | ramesh.yadav@school.com           | Physical Education    |
| Ms. Pooja Iyer         | pooja.iyer@school.com             | Art & Design          |
| Mr. Kiran Desai        | kiran.desai@school.com            | Music                 |
| Ms. Rekha Joshi        | rekha.joshi@school.com            | Hindi                 |
| Mr. Anil Tiwari        | anil.tiwari@school.com            | Environmental Science |

---

## Class Structure

10 classes with ~20 students each:

| Class    | Section | Students |
|----------|---------|----------|
| Grade 9  | A       | 20       |
| Grade 9  | B       | 20       |
| Grade 9  | C       | 20       |
| Grade 9  | D       | 20       |
| Grade 10 | A       | 20       |
| Grade 10 | B       | 20       |
| Grade 10 | C       | 20       |
| Grade 10 | D       | 20       |
| Grade 11 | A       | 20       |
| Grade 12 | A       | 20       |

---

## Data Files Structure

Each JSON file under `data/` is a self-contained profile card:

### `data/admin/super_admin.json`
```json
{
  "id": 1,
  "name": "Super Admin",
  "email": "admin@school.com",
  "role": "admin",
  "password": "Admin@123",
  "is_active": true
}
```

### `data/teachers/mr__rajesh_kumar.json`
```json
{
  "id": 2,
  "name": "Mr. Rajesh Kumar",
  "email": "rajesh.kumar@school.com",
  "role": "teacher",
  "subject": "Mathematics",
  "password": "Teacher@123"
}
```

### `data/students/aarav_agarwal_001.json`
```json
{
  "user_id": 17,
  "name": "Aarav Agarwal",
  "email": "aarav.agarwal@student.school.com",
  "role": "student",
  "roll_no": "001",
  "class": { "name": "Grade 9", "section": "A" },
  "password": "Student@123"
}
```

---

## Troubleshooting

**`Error: password authentication failed for user "postgres"`**
→ Update `DB_PASSWORD` in `backend/.env` to match your PostgreSQL password.

**`Error: database "attendance_system" does not exist`**
→ Run `CREATE DATABASE attendance_system;` in psql first.

**`Error: Cannot find module 'bcryptjs'`**
→ Run `npm install` inside the `backend/` folder.

**Port 5000 already in use**
→ Change `PORT=5000` to another port in `backend/.env`.
