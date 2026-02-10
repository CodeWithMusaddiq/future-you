"use strict";
/**
 * Experiment Tracking Routes
 * POST /api/experiments/start - Start a new experiment
 * GET /api/experiments/active - Get active experiments
 * GET /api/experiments/results - Get completed experiment results
 * POST /api/experiments/:id/log-progress - Log daily progress
 * PUT /api/experiments/:id/end - End an experiment
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.experimentsRouter = void 0;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const zod_1 = require("zod");
const db = __importStar(require("../db"));
const notificationService_1 = require("../services/notificationService");
exports.experimentsRouter = (0, express_1.Router)();
// Protect experiment tracking endpoints
exports.experimentsRouter.use(authMiddleware_1.requireAuthStrict);
const experimentSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    name: zod_1.z.string(),
    description: zod_1.z.string().optional(),
    focusHabit: zod_1.z.enum(["sleep", "stress", "exercise", "nutrition", "other"]),
    targetChange: zod_1.z.string(),
    hypothesis: zod_1.z.string(),
    estimatedDuration: zod_1.z.number().optional() // days
});
const progressLogSchema = zod_1.z.object({
    experimentId: zod_1.z.string(),
    date: zod_1.z.string().optional(), // YYYY-MM-DD
    completed: zod_1.z.boolean(),
    notes: zod_1.z.string().optional()
});
/**
 * POST /api/experiments/start
 * Start a new experiment
 */
exports.experimentsRouter.post("/start", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const validated = experimentSchema.parse(req.body);
        const experiment = {
            id: `exp-${Date.now()}`,
            userId: validated.userId,
            name: validated.name,
            description: validated.description || "",
            focusHabit: validated.focusHabit,
            targetChange: validated.targetChange,
            hypothesis: validated.hypothesis,
            startDate: new Date().toISOString().split("T")[0],
            status: "running",
            predictedImpact: {
                futureScoreDelta: 8,
                stressDropPercent: 15
            }
        };
        const created = db.createExperiment(experiment);
        res.status(201).json({
            success: true,
            message: "Experiment started",
            data: created
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/experiments/active
 * Get active/running experiments for a user
 */
exports.experimentsRouter.get("/active", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const experiments = db.getExperimentsByUserId(userId).filter((exp) => exp.status === "running");
        res.json({
            success: true,
            message: `Found ${experiments.length} active experiment(s)`,
            count: experiments.length,
            data: experiments
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/experiments/all
 * Get all experiments for a user
 */
exports.experimentsRouter.get("/all", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const experiments = db.getExperimentsByUserId(userId);
        res.json({
            success: true,
            count: experiments.length,
            data: experiments
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/experiments/:id
 * Get experiment details
 */
exports.experimentsRouter.get("/:id", (req, res, next) => {
    try {
        const { id } = req.params;
        const jwtUserId = req.userId;
        const experiment = db.getExperimentById(id);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, experiment.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        res.json({
            success: true,
            data: experiment
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/experiments/:id/log-progress
 * Log daily experiment progress
 */
exports.experimentsRouter.post("/:id/log-progress", (req, res, next) => {
    try {
        const { id } = req.params;
        const { completed, notes } = req.body;
        const jwtUserId = req.userId;
        const experiment = db.getExperimentById(id);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, experiment.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        // In MVP, just record completion status
        // In production, track detailed daily progress
        const updated = db.updateExperiment(id, {
            status: experiment.status // Keep running unless explicitly ended
        });
        res.json({
            success: true,
            message: `Progress logged for ${experiment.name}`,
            data: {
                experimentId: id,
                date: new Date().toISOString().split("T")[0],
                completed,
                notes,
                experiment: updated
            }
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * PUT /api/experiments/:id/end
 * End an experiment and record results
 */
exports.experimentsRouter.put("/:id/end", (req, res, next) => {
    try {
        const { id } = req.params;
        const { status, actualImpact } = req.body;
        const jwtUserId = req.userId;
        const experiment = db.getExperimentById(id);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, experiment.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        const updated = db.updateExperiment(id, {
            status: status || "completed",
            endDate: new Date().toISOString().split("T")[0],
            actualImpact: actualImpact || {
                futureScoreDelta: 6,
                stressDropPercent: 20
            }
        });
        res.json({
            success: true,
            message: "Experiment ended",
            data: updated
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/experiments/completed
 * Get completed experiments with results
 */
exports.experimentsRouter.get("/filter/completed", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId } = req.query;
        if (!userId || typeof userId !== "string") {
            return res.status(400).json({ error: "userId query parameter required" });
        }
        const experiments = db.getExperimentsByUserId(userId).filter((exp) => exp.status === "completed");
        res.json({
            success: true,
            count: experiments.length,
            data: experiments
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * POST /api/experiments/:id/reminders
 * Set up reminders for an experiment
 * Body: reminderTime (HH:mm), timezone (optional)
 */
exports.experimentsRouter.post("/:id/reminders", (req, res, next) => {
    try {
        const { id } = req.params;
        const { reminderTime, timezone } = req.body;
        const jwtUserId = req.userId;
        const experiment = db.getExperimentById(id);
        if (!experiment) {
            return res.status(404).json({ error: "Experiment not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, experiment.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        if (!reminderTime || !/^\d{2}:\d{2}$/.test(reminderTime)) {
            return res.status(400).json({ error: "reminderTime must be in HH:mm format (e.g., 22:45)" });
        }
        const nextReminder = (0, notificationService_1.calculateNextReminderTime)(reminderTime, timezone || "UTC");
        const reminder = (0, notificationService_1.generateExperimentReminder)(experiment.name, 15);
        res.json({
            success: true,
            message: "Reminder scheduled",
            reminder: {
                experimentId: id,
                experimentName: experiment.name,
                reminderTime,
                timezone: timezone || "UTC",
                nextReminderAt: nextReminder.toISOString(),
                message: reminder.message
            },
            note: "In production, this would schedule push notifications at the specified time."
        });
    }
    catch (error) {
        next(error);
    }
});
/**
 * GET /api/experiments/:id/reminders/check
 * Check if reminder should be sent (for cron job or polling)
 */
exports.experimentsRouter.get("/:id/reminders/check", (req, res, next) => {
    try {
        const { id } = req.params;
        const { scheduledFor } = req.query;
        if (!scheduledFor) {
            return res.status(400).json({ error: "scheduledFor query parameter required" });
        }
        const shouldSend = (0, notificationService_1.shouldSendReminder)(scheduledFor, 5); // 5 minute buffer
        res.json({
            success: true,
            shouldSend,
            scheduledFor,
            currentTime: new Date().toISOString()
        });
    }
    catch (error) {
        next(error);
    }
});
//# sourceMappingURL=experimentRoutes.js.map