const express = require("express");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// In-memory store initialized with the Set B seed records
const students = [
  {
    id: 201,
    rollNumber: "CSE2401",
    name: "Aarav Sharma",
    branch: "CSE",
    semester: 3,
    email: "aarav@example.com",
  },
  {
    id: 202,
    rollNumber: "ECE2402",
    name: "Diya Verma",
    branch: "ECE",
    semester: 3,
    email: "diya@example.com",
  },
  {
    id: 203,
    rollNumber: "CSE2403",
    name: "Kabir Singh",
    branch: "CSE",
    semester: 3,
    email: "kabir@example.com",
  },
];

// Monotonic counter prevents reusing deleted numeric IDs
let nextId = 204;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  const startTime = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - startTime;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`
    );
  });
  next();
});

/**
 * Parses a route :id parameter as a positive safe integer.
 * Returns null if the parameter is non-numeric, zero, or negative.
 */
function parseStudentId(rawId) {
  if (typeof rawId !== "string" || !/^\d+$/.test(rawId)) {
    return null;
  }
  const parsed = Number(rawId);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

/**
 * Validates and normalizes incoming student payload fields for POST and PUT.
 * Excludes `excludeId` when checking rollNumber uniqueness during updates.
 */
function validateStudentPayload(body, excludeId = null) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      valid: false,
      status: 400,
      errors: ["Request body must be a valid JSON object."],
    };
  }

  const errors = [];

  if (typeof body.rollNumber !== "string" || body.rollNumber.trim().length === 0) {
    errors.push("Field 'rollNumber' is required and must be a non-empty string.");
  }

  if (typeof body.name !== "string" || body.name.trim().length === 0) {
    errors.push("Field 'name' is required and must be a non-empty string.");
  }

  if (typeof body.branch !== "string" || body.branch.trim().length === 0) {
    errors.push("Field 'branch' is required and must be a non-empty string.");
  }

  if (
    typeof body.semester !== "number" ||
    !Number.isInteger(body.semester) ||
    body.semester < 1
  ) {
    errors.push("Field 'semester' is required and must be a positive integer.");
  }

  if (
    typeof body.email !== "string" ||
    !EMAIL_REGEX.test(body.email.trim())
  ) {
    errors.push("Field 'email' is required and must be a valid email address.");
  }

  if (errors.length > 0) {
    return { valid: false, status: 400, errors };
  }

  const normalized = {
    rollNumber: body.rollNumber.trim(),
    name: body.name.trim(),
    branch: body.branch.trim(),
    semester: body.semester,
    email: body.email.trim(),
  };

  const duplicateRoll = students.find(
    (student) =>
      student.id !== excludeId &&
      student.rollNumber.toLowerCase() === normalized.rollNumber.toLowerCase()
  );

  if (duplicateRoll) {
    return {
      valid: false,
      status: 400,
      errors: [`A student with rollNumber '${normalized.rollNumber}' already exists.`],
    };
  }

  return { valid: true, data: normalized };
}

// Root health/info endpoint
app.get("/", (req, res) => {
  res.status(200).json({
    message: "Student Record Management API (Set B) is running.",
    endpoints: [
      "GET /api/students",
      "POST /api/students",
      "GET /api/students/filter?branch=value",
      "GET /api/students/:id",
      "PUT /api/students/:id",
      "DELETE /api/students/:id",
    ],
  });
});

// 1. GET all student records
app.get("/api/students", (req, res) => {
  res.status(200).json(students);
});

// 6. Filter student records by branch (declared before /:id so 'filter' is not treated as an ID)
app.get("/api/students/filter", (req, res) => {
  const { branch } = req.query;

  if (typeof branch !== "string" || branch.trim().length === 0) {
    return res.status(200).json([]);
  }

  const normalizedBranch = branch.trim().toLowerCase();
  const matchingStudents = students.filter(
    (student) => student.branch.toLowerCase() === normalizedBranch
  );

  return res.status(200).json(matchingStudents);
});

// 3. GET single student record by numeric ID
app.get("/api/students/:id", (req, res) => {
  const id = parseStudentId(req.params.id);
  if (id === null) {
    return res.status(400).json({
      error: "Invalid student ID. ID must be a positive integer.",
    });
  }

  const student = students.find((record) => record.id === id);
  if (!student) {
    return res.status(404).json({
      error: `Student with ID ${id} not found.`,
    });
  }

  return res.status(200).json(student);
});

// 2. POST a new student record
app.post("/api/students", (req, res) => {
  const validation = validateStudentPayload(req.body);
  if (!validation.valid) {
    return res.status(validation.status).json({
      error: validation.errors[0],
      details: validation.errors,
    });
  }

  const newStudent = {
    id: nextId++,
    ...validation.data,
  };

  students.push(newStudent);
  return res.status(201).json(newStudent);
});

// 4. PUT / update an existing student record by numeric ID
app.put("/api/students/:id", (req, res) => {
  const id = parseStudentId(req.params.id);
  if (id === null) {
    return res.status(400).json({
      error: "Invalid student ID. ID must be a positive integer.",
    });
  }

  const studentIndex = students.findIndex((record) => record.id === id);
  if (studentIndex === -1) {
    return res.status(404).json({
      error: `Student with ID ${id} not found.`,
    });
  }

  const validation = validateStudentPayload(req.body, id);
  if (!validation.valid) {
    return res.status(validation.status).json({
      error: validation.errors[0],
      details: validation.errors,
    });
  }

  const updatedStudent = {
    id,
    ...validation.data,
  };

  students[studentIndex] = updatedStudent;
  return res.status(200).json(updatedStudent);
});

// 5. DELETE a student record by numeric ID
app.delete("/api/students/:id", (req, res) => {
  const id = parseStudentId(req.params.id);
  if (id === null) {
    return res.status(400).json({
      error: "Invalid student ID. ID must be a positive integer.",
    });
  }

  const studentIndex = students.findIndex((record) => record.id === id);
  if (studentIndex === -1) {
    return res.status(404).json({
      error: `Student with ID ${id} not found.`,
    });
  }

  const [deletedStudent] = students.splice(studentIndex, 1);
  return res.status(200).json({
    message: "Student record deleted successfully.",
    deletedStudent,
  });
});

// Catch-all 404 handler for undefined routes
app.use((req, res) => {
  res.status(404).json({
    error: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// Global error-handling middleware (including malformed JSON bodies)
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      error: "Invalid JSON syntax in request body.",
    });
  }

  console.error("Unhandled server error:", err);
  return res.status(500).json({
    error: "Internal server error.",
  });
});

if (require.main === module) {
  app.listen(PORT, (err) => {
    if (err) {
      console.error(`Failed to start server on port ${PORT}:`, err.message);
      process.exit(1);
    }
    console.log(`Student Record Management API server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;
