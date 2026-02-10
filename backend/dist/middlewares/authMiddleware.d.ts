import type { RequestHandler } from "express";
export declare const requireAuth: RequestHandler;
export declare const requireAuthStrict: RequestHandler;
/**
 * Middleware factory to enforce ownership:
 * checks that the JWT userId matches the requested resource's userId
 * Looks for userId in query params, body, or params
 */
export declare function requireOwnership(fieldName?: string): RequestHandler;
/**
 * Helper function to check if the authenticated user owns a resource
 * Returns true if ownership is valid, false otherwise
 * Use this for inline ownership checks in route handlers
 */
export declare function checkResourceOwnership(jwtUserId: string | undefined, resourceUserId: string | undefined): boolean;
/**
 * Helper to get authenticated userId from request
 * Throws error if not authenticated (use after requireAuthStrict)
 */
export declare function getAuthenticatedUserId(req: any): string;
//# sourceMappingURL=authMiddleware.d.ts.map