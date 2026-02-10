"use strict";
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.medicalRouter = void 0;
const express_1 = require("express");
const authMiddleware_1 = require("../middlewares/authMiddleware");
const zod_1 = require("zod");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const multer_1 = __importDefault(require("multer"));
const db_1 = require("../db");
const aiMedicalService_1 = require("../services/aiMedicalService");
// Schema for medical record upload
const medicalRecordSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    sourceFileName: zod_1.z.string(),
    sourceFilePath: zod_1.z.string().optional(),
    summary: zod_1.z.string(),
    plainLanguageSummary: zod_1.z.string(),
    structuredFindings: zod_1.z.record(zod_1.z.unknown()).default({}),
    citedSources: zod_1.z
        .array(zod_1.z.object({
        page: zod_1.z.number().optional(),
        snippet: zod_1.z.string().optional()
    }))
        .default([]),
    eventDate: zod_1.z.string().optional()
});
// Schema for PDF upload (simplified for MVP)
const pdfUploadSchema = zod_1.z.object({
    userId: zod_1.z.string(),
    sourceFileName: zod_1.z.string(),
    // In production, this would be multipart/form-data with file upload
    // For MVP, accept extracted data
    summary: zod_1.z.string().optional(),
    plainLanguageSummary: zod_1.z.string().optional(),
    structuredFindings: zod_1.z.record(zod_1.z.unknown()).optional(),
    citedSources: zod_1.z.array(zod_1.z.object({ page: zod_1.z.number().optional(), snippet: zod_1.z.string().optional() })).optional(),
    eventDate: zod_1.z.string().optional()
});
exports.medicalRouter = (0, express_1.Router)();
// protect medical routes
exports.medicalRouter.use(authMiddleware_1.requireAuthStrict);
// Ensure uploads directory exists
const uploadsDir = path_1.default.join(process.cwd(), "uploads");
if (!fs_1.default.existsSync(uploadsDir))
    fs_1.default.mkdirSync(uploadsDir);
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
        const unique = `${Date.now()}-${file.originalname.replace(/\s+/g, "_")}`;
        cb(null, unique);
    }
});
const upload = (0, multer_1.default)({ storage });
/**
 * POST /medical/upload
 * Upload and process medical record
 * For MVP, this accepts pre-parsed data
 * In production, would integrate with PDF parser + Claude API
 */
exports.medicalRouter.post("/upload", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const parsed = pdfUploadSchema.parse(req.body);
        const user = (0, db_1.getUserById)(parsed.userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        // Generate plain language summary if not provided (MVP version)
        const plainLanguageSummary = parsed.plainLanguageSummary || generatePlainLanguageSummary(parsed.summary || "");
        const record = (0, db_1.createMedicalRecord)({
            id: `medical-${parsed.userId}-${Date.now()}`,
            userId: parsed.userId,
            uploadedAt: new Date().toISOString(),
            sourceFileName: parsed.sourceFileName,
            sourceFilePath: parsed.sourceFileName,
            summary: parsed.summary || parsed.sourceFileName,
            plainLanguageSummary,
            structuredFindings: parsed.structuredFindings || {},
            citedSources: parsed.citedSources || [],
            eventDate: parsed.eventDate || new Date().toISOString().slice(0, 10)
        });
        res.status(201).json({
            success: true,
            record,
            message: `Medical record "${parsed.sourceFileName}" processed and stored.`
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /medical/upload-file
 * Accept a multipart/form-data upload (field name: `file`) and optional userId
 * Parses the PDF to extract text and stores a medical record.
 */
exports.medicalRouter.post("/upload-file", upload.single("file"), (0, authMiddleware_1.requireOwnership)("userId"), async (req, res, next) => {
    try {
        const userId = req.body.userId;
        if (!userId)
            return res.status(400).json({ error: "userId is required in form data" });
        const user = (0, db_1.getUserById)(userId);
        if (!user)
            return res.status(404).json({ error: "User not found" });
        const fileObj = req.file;
        if (!fileObj)
            return res.status(400).json({ error: "file is required" });
        // Read file and extract text using pdf-parse
        const filePath = fileObj.path;
        const data = fs_1.default.readFileSync(filePath);
        const pdfParse = await Promise.resolve().then(() => __importStar(require("pdf-parse")));
        // @ts-ignore - dynamic import
        const parsed = await pdfParse.default(data);
        const text = parsed.text || "";
        // Process with AI service (enhanced extraction)
        const aiProcessed = await (0, aiMedicalService_1.processMedicalDocumentWithAI)(text, fileObj.originalname);
        const record = (0, db_1.createMedicalRecord)({
            id: `medical-${userId}-${Date.now()}`,
            userId,
            uploadedAt: new Date().toISOString(),
            sourceFileName: fileObj.originalname,
            sourceFilePath: filePath,
            summary: aiProcessed.summary,
            plainLanguageSummary: aiProcessed.plainLanguageSummary,
            structuredFindings: {
                eventType: aiProcessed.eventType,
                findings: aiProcessed.findings,
                conditions: aiProcessed.conditions,
                tags: aiProcessed.tags
            },
            citedSources: aiProcessed.citedSources,
            eventDate: aiProcessed.eventDate || new Date().toISOString().slice(0, 10)
        });
        res.status(201).json({ success: true, record, message: "File uploaded and processed (text extracted)." });
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /medical/timeline
 * Get chronologically organized medical records for a user
 * Query: userId
 */
exports.medicalRouter.get("/timeline", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const records = (0, db_1.getMedicalRecordsByUserId)(userId);
        // Organize into cards with metadata
        const timeline = records.map((record) => ({
            id: record.id,
            date: record.eventDate || record.uploadedAt.slice(0, 10),
            title: extractTitle(record),
            summary: record.plainLanguageSummary,
            sourceFile: record.sourceFileName,
            tags: extractTags(record),
            citedSources: record.citedSources,
            connection: generateConnectionToFutureYou(record) ||
                "View your medical timeline to see how this may impact your health score."
        }));
        res.json({
            userId,
            count: timeline.length,
            timeline
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /medical/:recordId
 * Get a specific medical record
 */
exports.medicalRouter.get("/:recordId", (req, res, next) => {
    try {
        const { recordId } = req.params;
        const jwtUserId = req.userId;
        const record = (0, db_1.getMedicalRecordById)(recordId);
        if (!record) {
            return res.status(404).json({ error: "Medical record not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, record.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        res.json({
            ...record,
            tags: extractTags(record),
            title: extractTitle(record),
            connection: generateConnectionToFutureYou(record)
        });
    }
    catch (err) {
        next(err);
    }
});
/**
 * PUT /medical/:recordId
 * Update a medical record
 */
exports.medicalRouter.put("/:recordId", (req, res, next) => {
    try {
        const { recordId } = req.params;
        const jwtUserId = req.userId;
        const record = (0, db_1.getMedicalRecordById)(recordId);
        if (!record) {
            return res.status(404).json({ error: "Medical record not found" });
        }
        // Check ownership
        if (!(0, authMiddleware_1.checkResourceOwnership)(jwtUserId, record.userId)) {
            return res.status(403).json({ error: "Forbidden: you can only access your own data" });
        }
        const updates = req.body;
        const updated = (0, db_1.updateMedicalRecord)(recordId, {
            ...updates,
            uploadedAt: record.uploadedAt // Don't change original upload time
        });
        if (!updated) {
            return res.status(500).json({ error: "Failed to update medical record" });
        }
        res.json(updated);
    }
    catch (err) {
        next(err);
    }
});
/**
 * GET /medical/timeline/export
 * Export medical timeline as formatted text/JSON
 * Query: userId, format (json|text|pdf)
 */
exports.medicalRouter.get("/timeline/export", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const userId = req.query.userId;
        const format = req.query.format || "json";
        if (!userId) {
            return res.status(400).json({ error: "userId query parameter is required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const records = (0, db_1.getMedicalRecordsByUserId)(userId);
        const timeline = records
            .sort((a, b) => {
            const dateA = a.eventDate || a.uploadedAt.slice(0, 10);
            const dateB = b.eventDate || b.uploadedAt.slice(0, 10);
            return dateB.localeCompare(dateA);
        })
            .map((record) => ({
            date: record.eventDate || record.uploadedAt.slice(0, 10),
            title: extractTitle(record),
            summary: record.plainLanguageSummary,
            sourceFile: record.sourceFileName,
            tags: extractTags(record),
            findings: record.structuredFindings
        }));
        if (format === "text") {
            const textExport = timeline
                .map((item) => {
                return `Date: ${item.date}\nTitle: ${item.title}\nSummary: ${item.summary}\nTags: ${item.tags.join(", ")}\nSource: ${item.sourceFile}\n---\n`;
            })
                .join("\n");
            res.setHeader("Content-Type", "text/plain");
            res.setHeader("Content-Disposition", `attachment; filename="medical-timeline-${userId}.txt"`);
            res.send(textExport);
        }
        else if (format === "pdf") {
            // For PDF export, return JSON with note that PDF generation would be implemented
            // In production, use a library like pdfkit or puppeteer
            res.json({
                success: true,
                message: "PDF export would be generated here. Currently returning JSON format.",
                timeline,
                note: "To implement PDF export, use pdfkit or puppeteer library"
            });
        }
        else {
            // JSON format (default)
            res.json({
                success: true,
                userId,
                exportedAt: new Date().toISOString(),
                count: timeline.length,
                timeline
            });
        }
    }
    catch (err) {
        next(err);
    }
});
/**
 * POST /medical/timeline/share
 * Share medical timeline via email (simulated)
 * Body: userId, email, message (optional)
 */
exports.medicalRouter.post("/timeline/share", (0, authMiddleware_1.requireOwnership)("userId"), (req, res, next) => {
    try {
        const { userId, email, message } = req.body;
        if (!userId || !email) {
            return res.status(400).json({ error: "userId and email are required" });
        }
        const user = (0, db_1.getUserById)(userId);
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }
        const records = (0, db_1.getMedicalRecordsByUserId)(userId);
        const timeline = records
            .sort((a, b) => {
            const dateA = a.eventDate || a.uploadedAt.slice(0, 10);
            const dateB = b.eventDate || b.uploadedAt.slice(0, 10);
            return dateB.localeCompare(dateA);
        })
            .map((record) => ({
            date: record.eventDate || record.uploadedAt.slice(0, 10),
            title: extractTitle(record),
            summary: record.plainLanguageSummary,
            sourceFile: record.sourceFileName
        }));
        // In production, this would send an email using nodemailer or similar
        // For now, return success with the data that would be shared
        res.json({
            success: true,
            message: "Medical timeline shared successfully",
            sharedWith: email,
            customMessage: message || "Please find my medical timeline attached.",
            timeline: timeline.slice(0, 10), // Limit to 10 most recent for sharing
            note: "In production, this would send an email with the timeline. Implement using nodemailer or similar service."
        });
    }
    catch (err) {
        next(err);
    }
});
// ============= HELPER FUNCTIONS =============
/**
 * Extract a title from medical record
 */
function extractTitle(record) {
    // Check for common patterns in summary
    if (record.summary?.includes("Blood"))
        return "Blood Test";
    if (record.summary?.includes("X-ray"))
        return "X-Ray";
    if (record.summary?.includes("Checkup"))
        return "Annual Checkup";
    if (record.summary?.includes("MRI"))
        return "MRI Scan";
    if (record.summary?.includes("CT"))
        return "CT Scan";
    if (record.sourceFileName?.includes("checkup"))
        return "Medical Checkup";
    if (record.sourceFileName?.includes("lab"))
        return "Lab Results";
    return record.sourceFileName || "Medical Record";
}
/**
 * Extract tags from medical findings
 */
function extractTags(record) {
    const tags = [];
    // Check structuredFindings for known tags
    if (record.structuredFindings?.["tags"]) {
        tags.push(...record.structuredFindings["tags"]);
    }
    // Check summary for common conditions
    const summaryLower = (record.plainLanguageSummary || "").toLowerCase();
    if (summaryLower.includes("diabetic"))
        tags.push("diabetes-risk");
    if (summaryLower.includes("hypertension") || summaryLower.includes("blood pressure"))
        tags.push("hypertension");
    if (summaryLower.includes("vitamin"))
        tags.push("vitamin-deficiency");
    if (summaryLower.includes("cholesterol"))
        tags.push("cholesterol");
    if (summaryLower.includes("anemia"))
        tags.push("anemia");
    return [...new Set(tags)]; // Remove duplicates
}
/**
 * Generate a plain-language summary if not provided
 */
function generatePlainLanguageSummary(summary) {
    if (summary)
        return summary;
    return "Medical record uploaded. View source file for details.";
}
/**
 * Generate FutureYou connection messaging
 */
function generateConnectionToFutureYou(record) {
    const tags = extractTags(record);
    if (tags.includes("diabetes-risk")) {
        return "We noticed pre-diabetic markers. Improving sleep and exercise can reduce diabetes risk by up to 50%. Start a sleep experiment?";
    }
    if (tags.includes("hypertension")) {
        return "Your blood pressure readings are elevated. Regular movement and stress reduction can help. Try our exercise experiment.";
    }
    if (tags.includes("vitamin-deficiency")) {
        return "Vitamin deficiency can lower your energy levels. Supplements + sunlight may boost your Energy score by ~15%.";
    }
    if (tags.includes("cholesterol")) {
        return "High cholesterol increases future health risk. Diet and exercise improvements could lower this significantly.";
    }
    return null;
}
//# sourceMappingURL=medicalRoutes.js.map