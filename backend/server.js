const express = require('express');
const cors = require('cors');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const authRoutes    = require('./routes/auth');
const adminRoutes   = require('./routes/admin');
const teacherRoutes = require('./routes/teacher');
const studentRoutes = require('./routes/student');
const swaggerSpec   = require('./swagger');

const app = express();

app.use(cors());
app.use(express.json());

// -- Swagger UI ---------------------------------------------
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Attendance System API',
  customCss: '.swagger-ui .topbar { background-color: #4f46e5; }',
}));

// Serve raw OpenAPI JSON (useful for testing tools)
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));

// -- API routes ---------------------------------------------
app.use('/api/auth',    authRoutes);
app.use('/api/admin',   adminRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/student', studentRoutes);

// -- Health check -------------------------------------------
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// -- Serve frontend -----------------------------------------
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// -- 404 for unknown API routes -----------------------------
app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found' }));

// -- Start --------------------------------------------------
if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Swagger UI  ? http://localhost:${PORT}/api-docs`);
  });
}

module.exports = app; // export for tests
