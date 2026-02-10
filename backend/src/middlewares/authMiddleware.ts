import type { RequestHandler } from "express";
import { verifyToken } from "../services/authService";

export const requireAuth: RequestHandler = (req, _res, next) => {
  const auth = req.headers.authorization || req.headers.Authorization;
  const header = typeof auth === "string" ? auth : Array.isArray(auth) ? auth[0] : undefined;
  if (!header || !header.startsWith("Bearer ")) return next();

  const token = header.split(" ")[1];
  const decoded = verifyToken(token);
  if (!decoded) return next();

  // attach userId to request for downstream handlers
  (req as any).userId = (decoded as any).userId || (decoded as any).id;
  next();
};

export const requireAuthStrict: RequestHandler = (req, res, next) => {
  const auth = req.headers.authorization || req.headers.Authorization;
  const header = typeof auth === "string" ? auth : Array.isArray(auth) ? auth[0] : undefined;
  if (!header || !header.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });

  const token = header.split(" ")[1];
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: "Invalid token" });

  (req as any).userId = (decoded as any).userId || (decoded as any).id;
  next();
};

/**
 * Middleware factory to enforce ownership:
 * checks that the JWT userId matches the requested resource's userId
 * Looks for userId in query params, body, or params
 */
export function requireOwnership(fieldName = "userId"): RequestHandler {
  return (req, res, next) => {
    const jwtUserId = (req as any).userId;
    if (!jwtUserId) return res.status(401).json({ error: "Unauthorized" });

    // Try to find userId in query, params, or body
    const resourceUserId = req.query[fieldName] || req.params[fieldName] || req.body?.[fieldName];
    if (!resourceUserId) return res.status(400).json({ error: `Missing ${fieldName}` });

    if (jwtUserId !== resourceUserId) {
      return res.status(403).json({ error: "Forbidden: you can only access your own data" });
    }

    next();
  };
}

/**
 * Helper function to check if the authenticated user owns a resource
 * Returns true if ownership is valid, false otherwise
 * Use this for inline ownership checks in route handlers
 */
export function checkResourceOwnership(jwtUserId: string | undefined, resourceUserId: string | undefined): boolean {
  if (!jwtUserId) return false;
  if (!resourceUserId) return false;
  return jwtUserId === resourceUserId;
}

/**
 * Helper to get authenticated userId from request
 * Throws error if not authenticated (use after requireAuthStrict)
 */
export function getAuthenticatedUserId(req: any): string {
  const userId = req.userId;
  if (!userId) {
    throw new Error("User not authenticated");
  }
  return userId;
}
