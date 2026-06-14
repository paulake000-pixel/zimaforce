import { Router, Response } from "express";
import { db } from "../db/index.js";
import { clients } from "../db/schema.js";
import { eq, and } from "drizzle-orm";
import { authRequired, type AuthRequest } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

// ─── GET /api/clients/list ────────────────────────────────

router.get(
  "/list",
  authRequired,
  requireRole("company_admin", "project_manager", "quantity_surveyor", "finance_director"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;

      const rows = await db
        .select()
        .from(clients)
        .where(eq(clients.companyId, companyId))
        .orderBy(clients.name);

      res.json({ clients: rows });
    } catch (err) {
      console.error("List clients error:", err);
      res.status(500).json({ error: "Failed to fetch clients." });
    }
  },
);

// ─── POST /api/clients ───────────────────────────────────

router.post(
  "/",
  authRequired,
  requireRole("company_admin"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const {
        name,
        email,
        phone,
        address,
        city,
        country,
        taxId,
        contactPerson,
        notes,
      } = req.body;

      if (!name || name.trim().length === 0) {
        res.status(400).json({ error: "Client name is required." });
        return;
      }

      const [client] = await db
        .insert(clients)
        .values({
          name: name.trim(),
          email: email || "",
          phone: phone || "",
          address: address || "",
          city: city || "",
          country: country || "",
          taxId: taxId || "",
          contactPerson: contactPerson || "",
          notes: notes || "",
          companyId,
        })
        .returning();

      res.status(201).json({ client });
    } catch (err) {
      console.error("Create client error:", err);
      res.status(500).json({ error: "Failed to create client." });
    }
  },
);

// ─── PATCH /api/clients/:id ───────────────────────────────

router.patch(
  "/:id",
  authRequired,
  requireRole("company_admin"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);

      const [client] = await db
        .update(clients)
        .set({ ...req.body, updatedAt: new Date() })
        .where(and(eq(clients.id, id), eq(clients.companyId, companyId)))
        .returning();

      if (!client) {
        res.status(404).json({ error: "Client not found." });
        return;
      }

      res.json({ client });
    } catch (err) {
      console.error("Update client error:", err);
      res.status(500).json({ error: "Failed to update client." });
    }
  },
);

// ─── DELETE /api/clients/:id ──────────────────────────────

router.delete(
  "/:id",
  authRequired,
  requireRole("company_admin"),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { companyId } = req.auth!;
      const id = String(req.params.id);

      const [client] = await db
        .delete(clients)
        .where(and(eq(clients.id, id), eq(clients.companyId, companyId)))
        .returning();

      if (!client) {
        res.status(404).json({ error: "Client not found." });
        return;
      }

      res.json({ message: "Client deleted." });
    } catch (err) {
      console.error("Delete client error:", err);
      res.status(500).json({ error: "Failed to delete client." });
    }
  },
);

export default router;
