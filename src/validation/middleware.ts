import { Request, Response, NextFunction } from "express";
import { ZodSchema } from "zod";

/**
 * Creates Express middleware that validates req.body against a Zod schema.
 * On failure, returns 400 with a flat array of field-level error messages.
 */
export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map((e) => ({
        field: (e.path as (string | number)[]).join("."),
        message: e.message,
      }));
      res.status(400).json({ error: "Validation failed", errors });
      return;
    }
    req.body = result.data;
    next();
  };
}
