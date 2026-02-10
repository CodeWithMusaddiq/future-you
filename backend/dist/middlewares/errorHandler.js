"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const errorHandler = (err, _req, res, _next) => {
    // eslint-disable-next-line no-console
    console.error(err);
    const status = err.statusCode || 500;
    const message = err.message || "Internal server error";
    res.status(status).json({
        error: {
            message,
            ...(process.env.NODE_ENV !== "production" && { stack: err.stack })
        }
    });
};
exports.errorHandler = errorHandler;
//# sourceMappingURL=errorHandler.js.map