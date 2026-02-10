"use strict";
/**
 * Auth routes for user registration and login
 * For MVP, this is simplified without real JWT or password hashing
 * In production, use bcrypt for passwords and real JWT tokens
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const db_1 = require("../db");
const authService_1 = require("../services/authService");
const registerSchema = zod_1.z.object({
    id: zod_1.z.string(),
    email: zod_1.z.string().email().optional(),
    password: zod_1.z.string().min(6),
    age: zod_1.z.number().min(13).max(120),
    gender: zod_1.z.enum(["male", "female", "other"]),
    baselineHealthNotes: zod_1.z.string().optional()
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string()
});
exports.authRouter = (0, express_1.Router)();
/**
 * POST /auth/register
 * Register a new user
 */
exports.authRouter.post("/register", (req, res, next) => {
    try {
        (async () => {
            const parsed = registerSchema.parse(req.body);
            // Check if user already exists
            const existing = (0, db_1.getUserById)(parsed.id);
            if (existing)
                return res.status(409).json({ error: "User already exists" });
            const passwordHash = await (0, authService_1.hashPassword)(parsed.password);
            const user = {
                id: parsed.id,
                email: parsed.email,
                passwordHash,
                createdAt: new Date(),
                updatedAt: new Date(),
                age: parsed.age,
                gender: parsed.gender,
                baselineHealthNotes: parsed.baselineHealthNotes
            };
            (0, db_1.createUser)(user);
            const token = (0, authService_1.generateToken)({ userId: user.id });
            res.status(201).json({ success: true, user, token, message: `Welcome, ${parsed.id}!` });
        })();
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /auth/login
 * Login user (simplified for MVP - just verify user exists)
 */
exports.authRouter.post("/login", (req, res, next) => {
    try {
        (async () => {
            const parsed = loginSchema.parse(req.body);
            // Find user by email or id
            const user = parsed.email ? (0, db_1.getUserById)(parsed.email) || (0, db_1.getUserById)(parsed.email) : undefined;
            // Since getUserById expects id, try to find by email in users list
            // Fallback: search DB directly for user with matching email
            let found = user;
            if (!found) {
                const all = require("../db");
                const users = all.getDatabase().users;
                found = users.find((u) => u.email === parsed.email);
            }
            if (!found || !found.passwordHash)
                return res.status(404).json({ error: "User not found or password not set" });
            const ok = await (0, authService_1.comparePassword)(parsed.password, found.passwordHash);
            if (!ok)
                return res.status(401).json({ error: "Invalid credentials" });
            const token = (0, authService_1.generateToken)({ userId: found.id });
            res.json({ success: true, user: found, token, message: `Welcome back, ${found.id}!` });
        })();
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /auth/me
 * Get current authenticated user info
 * Query: userId
 */
exports.authRouter.get("/me", (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        res.json({
            user,
            authenticated: true
        });
    }
    catch (err) {
        next(err);
    }
});
//# sourceMappingURL=authRoutes.js.map