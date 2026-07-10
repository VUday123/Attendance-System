const request = require('supertest');
const app = require('../server');

let adminToken;
let teacherToken;

beforeAll(async () => {
  const adminRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@school.com', password: 'Admin@123' });
  adminToken = adminRes.body.token;

  const teacherRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'rajesh.kumar@school.com', password: 'Teacher@123' });
  teacherToken = teacherRes.body.token;
});

describe('GET /api/admin/users', () => {
  it('returns 403 for non-admin roles', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.statusCode).toBe(403);
  });

  it('returns 200 and array of users for admin', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('filters by role=student', async () => {
    const res = await request(app)
      .get('/api/admin/users?role=student')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.every(u => u.role === 'student')).toBe(true);
  });

  it('filters by role=teacher', async () => {
    const res = await request(app)
      .get('/api/admin/users?role=teacher')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.every(u => u.role === 'teacher')).toBe(true);
  });
});

describe('GET /api/admin/classes', () => {
  it('returns 200 and array of classes for admin', async () => {
    const res = await request(app)
      .get('/api/admin/classes')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });
});

describe('POST /api/admin/users — validation', () => {
  it('returns 400 when required fields are missing', async () => {
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Test User' }); // missing email, password, role
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for invalid role', async () => {
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'X', email: 'x@x.com', password: 'pass123', role: 'superuser' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 409 for duplicate email', async () => {
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dup', email: 'admin@school.com', password: 'Admin@123', role: 'admin' });
    expect(res.statusCode).toBe(409);
  });
});
