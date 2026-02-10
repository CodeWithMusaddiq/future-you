"use strict";
// import "dotenv/config";
// import express from "express";
// import cors from "cors";
// import helmet from "helmet";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// import { registerRoutes } from "./routes";
// import { errorHandler } from "./middlewares/errorHandler";
// import { notFoundHandler } from "./middlewares/notFoundHandler";
// import { loadConfig } from "./config/env";
// const app = express();
// app.use(helmet());
// app.use(cors());
// app.use(express.json());
// registerRoutes(app);
// app.use(notFoundHandler);
// app.use(errorHandler);
// const config = loadConfig();
// const PORT = config.PORT;
// app.listen(PORT, () => {
//   // eslint-disable-next-line no-console
//   console.log(`FutureYou backend running on port ${PORT}`);
// });
require("dotenv/config");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const routes_1 = require("./routes");
const errorHandler_1 = require("./middlewares/errorHandler");
const notFoundHandler_1 = require("./middlewares/notFoundHandler");
const env_1 = require("./config/env");
const app = (0, express_1.default)();
app.get("/", (req, res) => {
    res.json({
        message: "FutureYou backend is running 🚀",
    });
});
// Middlewares
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)());
app.use(express_1.default.json());
// Routes
(0, routes_1.registerRoutes)(app);
// Error handling
app.use(notFoundHandler_1.notFoundHandler);
app.use(errorHandler_1.errorHandler);
// Config & Port (SAFE)
const config = (0, env_1.loadConfig)();
const PORT = Number(config.PORT) || 4000;
// Start server
app.listen(PORT, () => {
    console.log(`🚀 FutureYou backend running on port ${PORT}`);
});
//# sourceMappingURL=index.js.map