import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

// ─── Types ────────────────────────────────────────────────

export interface AuthPayload {
  userId: string;
  email: string;
  companyId: string;
  userType: "founder" | "team_member";
  name: string;
  role: string;
  assignedProjectIds?: string[];
}

export interface AuthRequest extends Request {
  auth?: AuthPayload;
}

// ─── JWT helpers ──────────────────────────────────────────

const JWT_SECRET = process.env.JWT_SECRET || "zimaforce-dev-secret-change-in-production";
const JWT_EXPIRY = "7d";

export function generateToken(payload: AuthPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

// ─── Auth middleware ──────────────────────────────────────

export function authRequired(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid authorization header" });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
    req.auth = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
