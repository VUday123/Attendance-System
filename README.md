# Attendance & Marks Management System

A full-stack web app for managing student attendance and marks, with separate
logins and dashboards for **Admins**, **Teachers**, and **Students**.

Built with: Node.js + Express (backend/API), PostgreSQL (database), and plain
HTML/CSS/JavaScript (frontend) — no framework build step required.

---

## Features

- **JWT-based authentication** with bcrypt-hashed passwords, one login per role
- **Role-based access control** — every API route checks the user's role, and
  teachers can only see/edit the classes actually assigned to them
- **Admin**: create/manage teacher & student accounts, create classes, assign
  teachers and students to classes
- **Teacher**: mark daily attendance (present/absent/late) for their classes,
  view attendance % per student, enter/update subject marks
- **Student**: view their own attendance history + attendance %, and their
  own marks — read-only, can't see other students' data

---

## Project Structure

```
attendance-system/
├── backend/
│   ├── server.js              # Express app entry point
│   ├── config/db.js           # PostgreSQL connection pool
│   ├── middleware/auth.js     # JWT verification + role guard
│   ├── routes/
│   │   ├── auth.js            # login, /me, change-password
│   │   ├── admin.js           # user & class management
│   │   ├── teacher.js         # attendance + marks entry
│   │   └── student.js         # read-only attendance/marks views
│   ├── db/
│   │   ├── schema.sql         # table definitions
│   │   └── seed.js            # applies schema.sql + creates first admin
│   └── .env.example           # copy to .env and fill in your own values
└── frontend/
    ├── index.html              # login page
    ├── admin/dashboard.html
    ├── teacher/dashboard.html
    ├── student/dashboard.html
    ├── css/style.css
    └── js/api.js               # shared fetch helper (adds JWT header)
```

The Express server also serves the `frontend/` folder as static files, so
the whole app runs from a single server on one port.

---

## 1. Prerequisites

- [Node.js](https://nodejs.org) v18 or later
- [PostgreSQL](https://www.postgresql.org/download/) v13 or later, running
  locally or reachable over the network

---

## 2. Database setup

Create an empty database for the app (name doesn't matter, just match it in `.env`):

```bash
psql -U postgres -c "CREATE DATABASE attendance_system;"
```

You don't need to run `schema.sql` by hand — the seed script below does it
for you.

---

## 3. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Open `.env` and fill in your real values:

```env
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=attendance_system
DB_USER=postgres
DB_PASSWORD=your_actual_postgres_password

JWT_SECRET=replace_with_a_long_random_string     # e.g. output of: openssl rand -hex 32
JWT_EXPIRES_IN=8h

ADMIN_NAME=Super Admin
ADMIN_EMAIL=admin@school.com
ADMIN_PASSWORD=Admin@123
```

Then create the tables and your first admin account:

```bash
npm run seed
```

This is safe to re-run — it only creates the admin account if one doesn't
already exist, and `CREATE TABLE IF NOT EXISTS` won't touch existing data.

Start the server:

```bash
npm start
```

You should see: `Attendance system server running on http://localhost:5000`

---

## 4. Using the app

Open **http://localhost:5000** in your browser.

Log in with the admin account you configured in `.env`
(default: `admin@school.com` / `Admin@123`) and:

1. Go to the **Teachers** tab → create a teacher account
2. Go to the **Classes** tab → create a class and assign the teacher
3. Go to the **Students** tab → create student accounts and assign them to
   the class

Then log out and log back in as the teacher to mark attendance and enter
marks, or as a student to see the read-only attendance/marks view.

**Important:** change the default admin password after first login (there's
a `POST /api/auth/change-password` endpoint — wire up a settings page for it,
or call it directly, if you want that in the UI).

---

## 5. API Reference

All routes except `/api/auth/login` require an `Authorization: Bearer <token>`
header. Get a token from the login endpoint.

### Auth
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | Any logged-in user | Current user's profile |
| POST | `/api/auth/change-password` | Any logged-in user | `{ currentPassword, newPassword }` |

### Admin
| Method | Route | Description |
|---|---|---|
| POST | `/api/admin/users` | Create a user: `{ name, email, password, role, classId?, rollNo? }` |
| GET | `/api/admin/users?role=` | List users, optionally filtered by role |
| PUT | `/api/admin/users/:id` | Update name/email/active status |
| DELETE | `/api/admin/users/:id` | Delete a user |
| PUT | `/api/admin/students/:studentRowId/assign` | Move a student to a different class |
| POST | `/api/admin/classes` | Create a class: `{ name, section?, teacherId? }` |
| GET | `/api/admin/classes` | List all classes |
| PUT | `/api/admin/classes/:id` | Update a class |
| DELETE | `/api/admin/classes/:id` | Delete a class |

### Teacher (only for classes they're assigned to)
| Method | Route | Description |
|---|---|---|
| GET | `/api/teacher/classes` | Classes assigned to this teacher |
| GET | `/api/teacher/classes/:classId/students` | Roster for a class |
| POST | `/api/teacher/attendance` | `{ classId, date, records:[{studentId,status}] }` |
| GET | `/api/teacher/attendance/:classId/:date` | Attendance for one date |
| GET | `/api/teacher/attendance/:classId/summary` | Attendance % per student |
| POST | `/api/teacher/marks` | `{ studentId, classId, subject, examType, marksObtained, maxMarks }` |
| GET | `/api/teacher/marks/:classId` | All marks for a class |

### Student (own data only)
| Method | Route | Description |
|---|---|---|
| GET | `/api/student/profile` | Name, roll no, class |
| GET | `/api/student/attendance` | Full history + attendance % |
| GET | `/api/student/marks` | All marks entries |

---

## 6. Security notes

- Passwords are hashed with bcrypt (10 salt rounds) — never stored in plain text.
- JWTs are signed with `JWT_SECRET` — **use a long random value in production**,
  never the placeholder from `.env.example`.
- Every teacher/student route re-checks ownership server-side (e.g. a teacher
  cannot mark attendance for a class they're not assigned to, even by guessing
  a class ID), so the API is safe even if someone bypasses the UI.
- CORS is currently wide open (`app.use(cors())`) for easy local development.
  If you deploy this publicly, restrict it to your actual frontend origin.
- There's no rate-limiting on `/api/auth/login` — consider adding a package
  like `express-rate-limit` before deploying publicly, to slow down
  brute-force login attempts.

---

## 7. Possible next steps

- Password reset via email
- CSV export of attendance/marks
- Bulk-import students from a spreadsheet
- Parent/guardian login role
- Charts on the student dashboard (attendance trend over time)

Ask if you'd like help adding any of these.
