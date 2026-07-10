const request = require('supertest');
const app = require('../server');

describe('POST /api/auth/login', () => {
  it('returns 400 when email or password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'admin@school.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 401 for wrong credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@school.com', password: 'wrongpassword' });
    expect(res.statusCode).toBe(401);
    expect(res.body).toHaveProperty('error');
  });

  it('returns 200 and a token for valid admin credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@school.com', password: 'Admin@123' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.role).toBe('admin');
  });

  it('returns 200 and correct role for teacher login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rajesh.kumar@school.com', password: 'Teacher@123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.role).toBe('teacher');
  });

  it('returns 200 and correct role for student login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'aarav.agarwal@student.school.com', password: 'Student@123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.role).toBe('student');
  });
});

describe('GET /api/auth/me', () => {
  let token;

  beforeAll(async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@school.com', password: 'Admin@123' });
    token = res.body.token;
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with user data when authenticated', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('email', 'admin@school.com');
    expect(res.body).toHaveProperty('role', 'admin');
  });

  it('returns 403 with an invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalidtoken123');
    expect(res.statusCode).toBe(403);
  });
});
