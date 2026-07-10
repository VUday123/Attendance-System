const swaggerJsdoc = require("swagger-jsdoc");

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Attendance Management System API",
      version: "1.0.0",
      description:
        "REST API for managing school attendance, marks, users and classes. " +
        "Authenticate via POST /api/auth/login to get a JWT, then click **Authorize** and paste: Bearer <token>",
      contact: { name: "VUday123", url: "https://github.com/VUday123" },
    },
    servers: [{ url: "/api", description: "Current server" }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: { type: "string", example: "admin@school.com" },
            password: { type: "string", example: "Admin@123" },
          },
        },
        LoginResponse: {
          type: "object",
          properties: {
            token: { type: "string" },
            user: {
              type: "object",
              properties: {
                id: { type: "integer" },
                name: { type: "string" },
                email: { type: "string" },
                role: { type: "string", enum: ["admin", "teacher", "student"] },
              },
            },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "integer" },
            name: { type: "string" },
            email: { type: "string" },
            role: { type: "string", enum: ["admin", "teacher", "student"] },
            is_active: { type: "boolean" },
            created_at: { type: "string", format: "date-time" },
          },
        },
        Class: {
          type: "object",
          properties: {
            id: { type: "integer" },
            name: { type: "string", example: "Grade 10" },
            section: { type: "string", example: "A" },
            teacher_id: { type: "integer" },
            teacher_name: { type: "string" },
            student_count: { type: "integer" },
          },
        },
        AttendanceRecord: {
          type: "object",
          properties: {
            student_id: { type: "integer" },
            name: { type: "string" },
            roll_no: { type: "string" },
            status: { type: "string", enum: ["present", "absent", "late"] },
          },
        },
        Mark: {
          type: "object",
          properties: {
            subject: { type: "string", example: "Mathematics" },
            exam_type: { type: "string", example: "Midterm" },
            marks_obtained: { type: "number" },
            max_marks: { type: "number" },
            updated_at: { type: "string", format: "date-time" },
          },
        },
        Error: {
          type: "object",
          properties: { error: { type: "string" } },
        },
      },
    },
    tags: [
      { name: "Auth", description: "Authentication endpoints" },
      { name: "Admin", description: "Admin-only user and class management" },
      { name: "Teacher", description: "Teacher attendance and marks management" },
      { name: "Student", description: "Student self-service endpoints" },
    ],
    paths: {
      "/auth/login": {
        post: {
          tags: ["Auth"],
          summary: "Login and receive a JWT",
          requestBody: {
            required: true,
            content: { "application/json": { schema: { $ref: "#/components/schemas/LoginRequest" } } },
          },
          responses: {
            200: { description: "Login successful", content: { "application/json": { schema: { $ref: "#/components/schemas/LoginResponse" } } } },
            400: { description: "Missing fields" },
            401: { description: "Invalid credentials" },
          },
        },
      },
      "/auth/me": {
        get: {
          tags: ["Auth"],
          summary: "Get the currently authenticated user",
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: "Current user", content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } } },
            401: { description: "Not authenticated" },
          },
        },
      },
      "/auth/change-password": {
        post: {
          tags: ["Auth"],
          summary: "Change password",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["currentPassword", "newPassword"],
                  properties: {
                    currentPassword: { type: "string" },
                    newPassword: { type: "string", minLength: 6 },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Password updated" },
            401: { description: "Wrong current password" },
          },
        },
      },
      "/admin/users": {
        get: {
          tags: ["Admin"],
          summary: "List all users (optional ?role=student|teacher|admin filter)",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "query", name: "role", schema: { type: "string", enum: ["admin", "teacher", "student"] } }],
          responses: {
            200: { description: "Array of users", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/User" } } } } },
          },
        },
        post: {
          tags: ["Admin"],
          summary: "Create a new user (admin / teacher / student)",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name", "email", "password", "role"],
                  properties: {
                    name: { type: "string" },
                    email: { type: "string" },
                    password: { type: "string", minLength: 6 },
                    role: { type: "string", enum: ["admin", "teacher", "student"] },
                    classId: { type: "integer", description: "Required when role=student" },
                    rollNo: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: "User created", content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } } },
            409: { description: "Email already exists" },
          },
        },
      },
      "/admin/users/{id}": {
        put: {
          tags: ["Admin"],
          summary: "Update a user",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    email: { type: "string" },
                    is_active: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Updated user" }, 404: { description: "Not found" } },
        },
        delete: {
          tags: ["Admin"],
          summary: "Delete a user",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Deleted" }, 404: { description: "Not found" } },
        },
      },
      "/admin/classes": {
        get: {
          tags: ["Admin"],
          summary: "List all classes",
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: "Array of classes", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Class" } } } } },
          },
        },
        post: {
          tags: ["Admin"],
          summary: "Create a class",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name"],
                  properties: {
                    name: { type: "string", example: "Grade 10" },
                    section: { type: "string", example: "A" },
                    teacherId: { type: "integer" },
                  },
                },
              },
            },
          },
          responses: { 201: { description: "Class created" } },
        },
      },
      "/admin/classes/{id}": {
        put: {
          tags: ["Admin"],
          summary: "Update a class",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer" } }],
          requestBody: {
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { name: { type: "string" }, section: { type: "string" }, teacherId: { type: "integer" } },
                },
              },
            },
          },
          responses: { 200: { description: "Updated" } },
        },
        delete: {
          tags: ["Admin"],
          summary: "Delete a class",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "id", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Deleted" } },
        },
      },
      "/admin/students/{studentRowId}/assign": {
        put: {
          tags: ["Admin"],
          summary: "Assign a student to a class",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "studentRowId", required: true, schema: { type: "integer" } }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["classId"],
                  properties: { classId: { type: "integer" }, rollNo: { type: "string" } },
                },
              },
            },
          },
          responses: { 200: { description: "Student assigned" } },
        },
      },
      "/teacher/classes": {
        get: {
          tags: ["Teacher"],
          summary: "Get classes assigned to the logged-in teacher",
          security: [{ bearerAuth: [] }],
          responses: {
            200: { description: "Array of classes", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Class" } } } } },
          },
        },
      },
      "/teacher/classes/{classId}/students": {
        get: {
          tags: ["Teacher"],
          summary: "Get student roster for a class",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "classId", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Student list" } },
        },
      },
      "/teacher/attendance": {
        post: {
          tags: ["Teacher"],
          summary: "Mark / update attendance for a class on a date",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["classId", "date", "records"],
                  properties: {
                    classId: { type: "integer" },
                    date: { type: "string", format: "date", example: "2024-07-10" },
                    records: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          studentId: { type: "integer" },
                          status: { type: "string", enum: ["present", "absent", "late"] },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Attendance saved" } },
        },
      },
      "/teacher/attendance/{classId}/{date}": {
        get: {
          tags: ["Teacher"],
          summary: "Get attendance for a specific class and date",
          security: [{ bearerAuth: [] }],
          parameters: [
            { in: "path", name: "classId", required: true, schema: { type: "integer" } },
            { in: "path", name: "date", required: true, schema: { type: "string", format: "date" }, example: "2024-07-10" },
          ],
          responses: { 200: { description: "Attendance records", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/AttendanceRecord" } } } } } },
        },
      },
      "/teacher/attendance/{classId}/summary": {
        get: {
          tags: ["Teacher"],
          summary: "Get attendance percentage summary for a class",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "classId", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Summary per student" } },
        },
      },
      "/teacher/marks": {
        post: {
          tags: ["Teacher"],
          summary: "Add or update a mark entry",
          security: [{ bearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["studentId", "classId", "subject", "examType", "marksObtained", "maxMarks"],
                  properties: {
                    studentId: { type: "integer" },
                    classId: { type: "integer" },
                    subject: { type: "string", example: "Mathematics" },
                    examType: { type: "string", example: "Midterm" },
                    marksObtained: { type: "number" },
                    maxMarks: { type: "number" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Mark saved" } },
        },
      },
      "/teacher/marks/{classId}": {
        get: {
          tags: ["Teacher"],
          summary: "Get all marks for a class",
          security: [{ bearerAuth: [] }],
          parameters: [{ in: "path", name: "classId", required: true, schema: { type: "integer" } }],
          responses: { 200: { description: "Marks array" } },
        },
      },
      "/student/profile": {
        get: {
          tags: ["Student"],
          summary: "Get own profile",
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: "Student profile" } },
        },
      },
      "/student/attendance": {
        get: {
          tags: ["Student"],
          summary: "Get own full attendance history and summary",
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: "Attendance history + summary" } },
        },
      },
      "/student/marks": {
        get: {
          tags: ["Student"],
          summary: "Get own marks",
          security: [{ bearerAuth: [] }],
          responses: { 200: { description: "Marks array", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Mark" } } } } } },
        },
      },
    },
  },
  apis: [],
};

const swaggerSpec = swaggerJsdoc(options);
module.exports = swaggerSpec;
