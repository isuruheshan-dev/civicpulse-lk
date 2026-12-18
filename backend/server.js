
const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Database
const pool = require("./db");

// Existing routes
const issueRoutes = require("./routes/issueRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const officerRoutes = require("./routes/officerRoutes");

// New authentication security
const {
  loginLimiter,
  registerLimiter
} = require("./middleware/authEntryLimiters");

// Create Express application FIRST
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Authentication rate limiting
// Must be registered BEFORE authentication routes
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/register", registerLimiter);

// Existing API routes
app.use("/api/issues", issueRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/officer", officerRoutes);
app.use("/api/work-orders", require("./routes/workOrderRoutes"));
app.use("/api/finance", require("./routes/financeRoutes"));
app.use("/api/workforce", require("./routes/workforceRoutes"));
app.use("/api/completions", require("./routes/completionRoutes"));
app.use("/api/performance", require("./routes/performanceRoutes"));

// Admin moderation
app.use(
  "/api/moderation",
  require("./routes/moderationRoutes")
);

// Ban appeal system
app.use(
  "/api/appeals",
  require("./routes/appealsRoutes")
);

// Email verification and password recovery
app.use(
  "/api/auth",
  require("./routes/authExtrasRoutes")
);

// Server port
const PORT = 5000;

// API health check
app.get("/", (req, res) => {
  res.json({
    message: "CivicPulse LK API is running"
  });
});

// Database connection test
app.get("/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.json({
      message: "Database connected successfully",
      databaseTime: result.rows[0].now,
    });
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      message: "Database connection failed",
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`CivicPulse server running on port ${PORT}`);
});
