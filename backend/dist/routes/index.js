"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerRoutes = registerRoutes;
const express_1 = __importDefault(require("express"));
const healthRoutes_1 = require("./system/healthRoutes");
const authRoutes_1 = require("./authRoutes");
const simulatorRoutes_1 = require("./simulatorRoutes");
const loggingRoutes_1 = require("./loggingRoutes");
const stressRoutes_1 = require("./stressRoutes");
const medicalRoutes_1 = require("./medicalRoutes");
const insightsRoutes_1 = require("./insightsRoutes");
const experimentsRoutes_1 = require("./experimentsRoutes");
const habitsRoutes_1 = require("./habitsRoutes");
const healthRoutes_2 = require("./healthRoutes");
const experimentRoutes_1 = require("./experimentRoutes");
function registerRoutes(app) {
    const api = express_1.default.Router();
    api.use("/system", healthRoutes_1.healthRouter);
    api.use("/auth", authRoutes_1.authRouter);
    api.use("/simulator", simulatorRoutes_1.simulatorRouter);
    api.use("/logging", loggingRoutes_1.loggingRouter);
    api.use("/stress", stressRoutes_1.stressRouter);
    api.use("/medical", medicalRoutes_1.medicalRouter);
    api.use("/insights", insightsRoutes_1.insightsRouter);
    api.use("/experiments", experimentsRoutes_1.experimentsRouter);
    // New routes
    api.use("/habits", habitsRoutes_1.habitsRouter);
    api.use("/health", healthRoutes_2.healthRouter);
    api.use("/experiments-tracking", experimentRoutes_1.experimentsRouter);
    app.use("/api", api);
}
//# sourceMappingURL=index.js.map