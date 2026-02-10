"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadConfig = loadConfig;
const zod_1 = require("zod");
const EnvSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: zod_1.z
        .string()
        .transform((v) => parseInt(v, 10))
        .refine((v) => !Number.isNaN(v), "PORT must be a number")
        .default("3000"),
    DATABASE_URL: zod_1.z.string().optional(),
    OPENAI_API_KEY: zod_1.z.string().optional(),
    JWT_SECRET: zod_1.z.string().default("dev-secret")
});
let cachedConfig = null;
function loadConfig() {
    if (cachedConfig)
        return cachedConfig;
    const parsed = EnvSchema.safeParse(process.env);
    if (!parsed.success) {
        // In early prototype mode, log and throw a simple error
        // eslint-disable-next-line no-console
        console.error("Invalid environment configuration", parsed.error.flatten());
        throw new Error("Invalid environment configuration");
    }
    const cfg = parsed.data;
    cachedConfig = {
        ...cfg,
        PORT: cfg.PORT || 3000
    };
    return cachedConfig;
}
//# sourceMappingURL=env.js.map