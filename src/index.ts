import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./routes/auth.js";
import uploadRoutes from "./routes/uploads.js";
import notificationRoutes from "./routes/notifications.js";
import projectRoutes from "./routes/projects.js";
import clientRoutes from "./routes/clients.js";
import teamMemberRoutes from "./routes/team-members.js";
import budgetRoutes from "./routes/budget.js";
import costTrackingRoutes from "./routes/cost-tracking.js";
import varianceRoutes from "./routes/variance.js";
import evmRoutes from "./routes/evm.js";
import milestoneRoutes from "./routes/milestones.js";
import subcontractorRoutes from "./routes/subcontractors.js";
import variationRoutes from "./routes/variations.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const isDev = process.env.NODE_ENV !== "production";

// Middleware
app.use(
  cors({
    origin: isDev
      ? process.env.FRONTEND_URL || "http://localhost:5173"
      : process.env.SERVER_URL || `http://localhost:${PORT}`,
    credentials: true,
  }),
);
app.use(express.json());

// ── Serve frontend static files in production ────────────────
const publicDir = path.resolve(__dirname, "..", "public");
app.use(express.static(publicDir));

// Health check
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "healthy" });
});

// Mount API routes
app.use("/api/auth", authRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/team-members", teamMemberRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/projects", budgetRoutes);
app.use("/api/projects", costTrackingRoutes);
app.use("/api/projects", varianceRoutes);
app.use("/api/projects", evmRoutes);
app.use("/api/projects", milestoneRoutes);
app.use("/api/subcontractors", subcontractorRoutes);
app.use("/api/variations", variationRoutes);

// ── SPA fallback: serve index.html for all non-API routes ────
app.get("/{*path}", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, () => {
  console.log(`🚀 ZimaForce ERP server running on http://localhost:${PORT}`);
  console.log(`   Mode: ${isDev ? "development" : "production"}`);
});
