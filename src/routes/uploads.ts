import { Router, Response, NextFunction } from "express";
import multer from "multer";
import { uploadToCloudinary } from "../lib/cloudinary.js";
import { AuthRequest, authRequired } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

// ─── Multer config (memory storage so we get a Buffer) ───

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "text/csv",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/vnd.dwg",
      "application/dwg",
      "application/acad",
      "application/x-autocad",
      "drawing/dwg",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`File type '${file.mimetype}' is not allowed.`));
    }
  },
});

// ─── POST /api/uploads/:category ─────────────────────────
// category: "suppliers" | "subcontractors" | "costcodes" | "assets" | "documents"

router.post(
  "/:category",
  authRequired,
  requireRole("company_admin", "quantity_surveyor", "project_manager", "site_manager"),
  (req: AuthRequest, _res: Response, next: NextFunction) => {
    upload.single("file")(req, _res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          _res.status(400).json({ error: "File too large. Maximum size is 10 MB." });
          return;
        }
        _res.status(400).json({ error: err.message });
        return;
      }
      if (err instanceof Error) {
        _res.status(400).json({ error: err.message });
        return;
      }
      next();
    });
  },
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "No file provided." });
        return;
      }

      const { companyId } = req.auth!;
      const category = String(req.params.category);
      const timestamp = Date.now();
      const originalName = String(file.originalname);
      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const publicId = `${companyId}/${category}/${timestamp}_${safeName}`;

      const url = await uploadToCloudinary(file.buffer, category, publicId, String(file.mimetype));

      res.json({
        message: "File uploaded successfully.",
        file: {
          originalName: String(file.originalname),
          size: file.size,
          mimeType: String(file.mimetype),
          url,
          publicId,
        },
      });
    } catch (err) {
      console.error("Upload error:", err);
      res.status(500).json({ error: "Failed to upload file." });
    }
  },
);

// ─── Export ───────────────────────────────────────────────

export default router;
