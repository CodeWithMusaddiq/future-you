"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuthStrict = exports.requireAuth = void 0;
exports.requireOwnership = requireOwnership;
exports.checkResourceOwnership = checkResourceOwnership;
exports.getAuthenticatedUserId = getAuthenticatedUserId;
const authService_1 = require("../services/authService");
const requireAuth = (req, _res, next) => {
    const auth = req.headers.authorization || req.headers.Authorization;
    const header = typeof auth === "string" ? auth : Array.isArray(auth) ? auth[0] : undefined;
    if (!header || !header.startsWith("Bearer "))
        return next();
    const token = header.split(" ")[1];
    const decoded = (0, authService_1.verifyToken)(token);
    if (!decoded)
        return next();
    // attach userId to request for downstream handlers
    req.userId = decoded.userId || decoded.id;
    next();
};
exports.requireAuth = requireAuth;
const requireAuthStrict = (req, res, next) => {
    const auth = req.headers.authorization || req.headers.Authorization;
    const header = typeof auth === "string" ? auth : Array.isArray(auth) ? auth[0] : undefined;
    if (!header || !header.startsWith("Bearer "))
        return res.status(401).json({ error: "Unauthorized" });
    const token = header.split(" ")[1];
    const decoded = (0, authService_1.verifyToken)(token);
    if (!decoded)
        return res.status(401).json({ error: "Invalid token" });
    req.userId = decoded.userId || decoded.id;
    next();
};
exports.requireAuthStrict = requireAuthStrict;
/**
 * Middleware factory to enforce ownership:
 * checks that the JWT userId matches the requested resource's userId
 * Looks for userId in query params, body, or params
 */
function requireOwnership(fieldName = "userId") {
    return (req, res, next) => {
        const jwtUserId = req.userId;
        if (!jwtUserId)
            return res.status(401).json({ error: "Unauthorized" });
        // Try to find userId in query, params, or body
        const resourceUserId = req.query[fieldName] || req.params[fieldName] || req.body?.[fieldName];
        if (!resourceUserId)
            return res.status(400).json({ error: `Missing ${fieldName}` });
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
function checkResourceOwnership(jwtUserId, resourceUserId) {
    if (!jwtUserId)
        return false;
    if (!resourceUserId)
        return false;
    return jwtUserId === resourceUserId;
}
/**
 * Helper to get authenticated userId from request
 * Throws error if not authenticated (use after requireAuthStrict)
 */
function getAuthenticatedUserId(req) {
    const userId = req.userId;
    if (!userId) {
        throw new Error("User not authenticated");
    }
    return userId;
}
//# sourceMappingURL=authMiddleware.js.map