const express = require("express");
const cors = require("cors");
const path = require("path");
const env = require("./config/env");

const systemRoutes = require("./routes/systemRoutes");
const plannerRoutes = require("./routes/plannerRoutes");
const academicRoutes = require("./routes/academicRoutes");
const materialsRoutes = require("./routes/materialsRoutes");
const remindersRoutes = require("./routes/remindersRoutes");
const aiRoutes = require("./routes/aiRoutes");

function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (
          origin.startsWith("http://localhost") ||
          origin.startsWith("http://127.0.0.1") ||
          env.frontendOrigins.includes(origin) ||
          origin.endsWith(".onrender.com")
        ) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: false
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  // API Routes (No Authentication Required)
  app.use("/api", systemRoutes);
  app.use("/api", plannerRoutes);
  app.use("/api", academicRoutes);
  app.use("/api", materialsRoutes);
  app.use("/api", remindersRoutes);
  app.use("/api", aiRoutes);

  // Serve existing frontend static files from project root
  const frontendRoot = path.resolve(__dirname, "../../");
  app.use("/css", express.static(path.join(frontendRoot, "css")));
  app.use("/js", express.static(path.join(frontendRoot, "js")));
  app.get("/", (_req, res) => {
    res.sendFile(path.join(frontendRoot, "index.html"));
  });

  // Error Handler
  app.use((err, _req, res, _next) => {
    const status = err.status || (err.name === "MulterError" ? 400 : 500);
    res.status(status).json({
      message: err.message || "Internal server error"
    });
  });

  return app;
}

module.exports = createApp;
