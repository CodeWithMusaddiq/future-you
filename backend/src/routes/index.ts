import type { Express } from "express";
import express from "express";

import { healthRouter } from "./system/healthRoutes";
import { authRouter } from "./authRoutes";
import { simulatorRouter } from "./simulatorRoutes";
import { loggingRouter } from "./loggingRoutes";
import { stressRouter } from "./stressRoutes";
import { medicalRouter } from "./medicalRoutes";
import { insightsRouter } from "./insightsRoutes";
import { experimentsRouter } from "./experimentsRoutes";
import { habitsRouter } from "./habitsRoutes";
import { healthRouter as healthMetricsRouter } from "./healthRoutes";
import { experimentsRouter as experimentsTrackingRouter } from "./experimentRoutes";

export function registerRoutes(app: Express) {
  const api = express.Router();

  api.use("/system", healthRouter);
  api.use("/auth", authRouter);
  api.use("/simulator", simulatorRouter);
  api.use("/logging", loggingRouter);
  api.use("/stress", stressRouter);
  api.use("/medical", medicalRouter);
  api.use("/insights", insightsRouter);
  api.use("/experiments", experimentsRouter);
  
  // New routes
  api.use("/habits", habitsRouter);
  api.use("/health", healthMetricsRouter);
  api.use("/experiments-tracking", experimentsTrackingRouter);

  app.use("/api", api);
}

