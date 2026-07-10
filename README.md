<h1 align="center">?? Attendance Management System</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/JWT-Auth-orange?logo=jsonwebtokens" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?logo=docker&logoColor=white" />
  <img src="https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=githubactions&logoColor=white" />
</p>

<p align="center">
  A full-stack school attendance and marks management system with role-based authentication for <strong>Admin</strong>, <strong>Teachers</strong>, and <strong>Students</strong>.
</p>

---

## ? Features

| Role | Capabilities |
|------|-------------|
| **Admin** | Create/manage teachers, students, classes · Assign teachers to classes |
| **Teacher** | Mark daily attendance · Enter/update exam marks · View class summaries |
| **Student** | View own attendance history & percentage · View exam marks |

- ?? JWT-based authentication with role guards
- ??? PostgreSQL with parameterised queries (no SQL injection)
- ?? Individual JSON profile files for every user (`data/students/`, `data/teachers/`, `data/admin/`)
- ?? Single-server setup — Express serves the frontend statically
- ?? Interactive API docs via **Swagger UI** at `/api-docs`
- ?? Docker + Docker Compose for one-command setup
- ? Integration tests with **Jest + Supertest**
- ?? CI/CD via **GitHub Actions**

---

## ?? Quick Start

### Option A — Docker (recommended)

```bash
git clone https://github.com/VUday123/attendance-system.git
cd attendance-system

cp backend/.env.example backend/.env
# Edit backend/.env and set a strong JWT_SECRET

docker compose up --build
```

App will be available at **http://localhost:5000**

---

### Option B — Local (Node + PostgreSQL)

#### Prerequisites
- Node.js v18+
- PostgreSQL 14+ running locally

#### Steps

```bash
# 1. Clone
git clone https://github.com/VUday123/attendance-system.git
cd attendance-system/backend

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Open .env and set DB_PASSWORD and JWT_SECRET

# 4. Create the database
psql -U postgres -c "CREATE DATABASE attendance_system;"

# 5. Seed (creates tables + 1 admin + 15 teachers + 200 students)
npm run seed

# 6. Start
npm start
```

Open **http://localhost:5000**

---

## ?? Default Login Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@school.com` | `Admin@123` |
| Teacher | `rajesh.kumar@school.com` | `Teacher@123` |
| Student | `aarav.agarwal@student.school.com` | `Student@123` |

> ?? Change all passwords immediately after first login.

---

## ?? API Documentation

Interactive Swagger UI is available at:

```
http://localhost:5000/api-docs
```

### Endpoint Summary

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | Public | Login, returns JWT |
| GET | `/api/auth/me` | Any | Get current user |
| POST | `/api/auth/change-password` | Any | Change password |
| GET | `/api/admin/users` | Admin | List all users |
| POST | `/api/admin/users` | Admin | Create user |
| PUT | `/api/admin/users/:id` | Admin | Update user |
| DELETE | `/api/admin/users/:id` | Admin | Delete user |
| GET | `/api/admin/classes` | Admin | List classes |
| POST | `/api/admin/classes` | Admin | Create class |
| GET | `/api/teacher/classes` | Teacher | My classes |
| GET | `/api/teacher/attendance/:classId/:date` | Teacher | Get attendance for date |
| POST | `/api/teacher/attendance` | Teacher | Save attendance |
| GET | `/api/teacher/attendance/:classId/summary` | Teacher | Attendance summary |
| POST | `/api/teacher/marks` | Teacher | Save marks |
| GET | `/api/student/profile` | Student | My profile |
| GET | `/api/student/attendance` | Student | My attendance |
| GET | `/api/student/marks` | Student | My marks |

---

## ??? Project Structure

```
attendance-system/
+-- backend/
¦   +-- config/
¦   ¦   +-- db.js              # PostgreSQL pool
¦   +-- db/
¦   ¦   +-- schema.sql         # Table definitions
¦   ¦   +-- seed.js            # Seeds 200 students, 15 teachers, 1 admin
¦   +-- middleware/
¦   ¦   +-- auth.js            # JWT authenticate + authorize
¦   +-- routes/
¦   ¦   +-- auth.js            # Login, me, change-password
¦   ¦   +-- admin.js           # User & class management
¦   ¦   +-- teacher.js         # Attendance & marks
¦   ¦   +-- student.js         # Student self-service
¦   +-- tests/
¦   ¦   +-- auth.test.js       # Auth endpoint tests
¦   ¦   +-- admin.test.js      # Admin endpoint tests
¦   +-- swagger.js             # OpenAPI spec
¦   +-- server.js              # Express app entry point
¦   +-- Dockerfile
¦   +-- .env.example
¦   +-- package.json
+-- frontend/
¦   +-- index.html             # Login page
¦   +-- admin/                 # Admin dashboard
¦   +-- teacher/               # Teacher dashboard
¦   +-- student/               # Student dashboard
¦   +-- css/style.css
¦   +-- js/api.js
+-- data/
¦   +-- admin/                 # 1 JSON profile file
¦   +-- teachers/              # 15 JSON profile files
¦   +-- students/              # 200 JSON profile files
+-- docker-compose.yml
+-- .github/
¦   +-- workflows/
¦       +-- ci.yml             # GitHub Actions CI
+-- .gitignore
+-- SETUP.md
+-- README.md
```

---

## ?? Docker

```bash
# Build and start everything (app + postgres)
docker compose up --build

# Stop
docker compose down

# Stop and remove volumes (wipes database)
docker compose down -v
```

---

## ? Tests

```bash
cd backend
npm test
```

Tests cover:
- `POST /api/auth/login` — valid login, wrong password, inactive user
- `GET /api/auth/me` — authenticated, unauthenticated
- `POST /api/admin/users` — create user, duplicate email
- `GET /api/admin/classes` — list classes

---

## ?? CI/CD

GitHub Actions runs on every push and pull request to `main`:

1. Spins up a PostgreSQL service container
2. Installs dependencies
3. Runs the test suite
4. Reports pass/fail

See `.github/workflows/ci.yml`

---

## ?? Security Notes

- Passwords hashed with **bcrypt** (10 rounds)
- JWT tokens expire after **8 hours**
- SQL injection prevented via **parameterised queries**
- `.env` is git-ignored — never committed
- Role-based middleware on every protected route

---

## ?? License

MIT
