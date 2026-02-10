/**
 * Auth routes for user registration and login
 * For MVP, this is simplified without real JWT or password hashing
 * In production, use bcrypt for passwords and real JWT tokens
 */

import { Router } from "express";
import { z } from "zod";

import { createUser, getUserById } from "../db";
import type { User, Gender } from "../models/core";
import { hashPassword, comparePassword, generateToken } from "../services/authService";

const registerSchema = z.object({
  id: z.string(),
  email: z.string().email().optional(),
  password: z.string().min(6),
  age: z.number().min(13).max(120),
  gender: z.enum(["male", "female", "other"]),
  baselineHealthNotes: z.string().optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export const authRouter = Router();

/**
 * POST /auth/register
 * Register a new user
 */
authRouter.post("/register", (req, res, next) => {
  try {
    (async () => {
      const parsed = registerSchema.parse(req.body);

      // Check if user already exists
      const existing = getUserById(parsed.id);
      if (existing) return res.status(409).json({ error: "User already exists" });

      const passwordHash = await hashPassword(parsed.password);

      const user: User = {
        id: parsed.id,
        email: parsed.email,
        passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
        age: parsed.age,
        gender: parsed.gender as Gender,
        baselineHealthNotes: parsed.baselineHealthNotes
      };

      createUser(user);

      const token = generateToken({ userId: user.id });

      res.status(201).json({ success: true, user, token, message: `Welcome, ${parsed.id}!` });
    })();
  } catch (err) {
    next(err);
  }
});

/**
 * POST /auth/login
 * Login user (simplified for MVP - just verify user exists)
 */
authRouter.post("/login", (req, res, next) => {
  try {
    (async () => {
      const parsed = loginSchema.parse(req.body);

      // Find user by email or id
      const user = parsed.email ? getUserById(parsed.email) || getUserById(parsed.email) : undefined;
      // Since getUserById expects id, try to find by email in users list
      // Fallback: search DB directly for user with matching email
      let found = user;
      if (!found) {
        const all = require("../db");
        const users = all.getDatabase().users as User[];
        found = users.find((u) => u.email === parsed.email);
      }

      if (!found || !found.passwordHash) return res.status(404).json({ error: "User not found or password not set" });

      const ok = await comparePassword(parsed.password, found.passwordHash);
      if (!ok) return res.status(401).json({ error: "Invalid credentials" });

      const token = generateToken({ userId: found.id });

      res.json({ success: true, user: found, token, message: `Welcome back, ${found.id}!` });
    })();
  } catch (err) {
    next(err);
  }
});

/**
 * GET /auth/me
 * Get current authenticated user info
 * Query: userId
 */
authRouter.get("/me", (req, res, next) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      return res.status(400).json({ error: "userId query parameter is required" });
    }

    const user = getUserById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      user,
      authenticated: true
    });
  } catch (err) {
    next(err);
  }
});
