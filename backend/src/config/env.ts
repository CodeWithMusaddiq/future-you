import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z
    .string()
    .transform((v) => parseInt(v, 10))
    .refine((v) => !Number.isNaN(v), "PORT must be a number")
    .default("3000"),
  DATABASE_URL: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  JWT_SECRET: z.string().default("dev-secret")
});

export type AppConfig = z.infer<typeof EnvSchema> & {
  PORT: number;
};

let cachedConfig: AppConfig | null = null;

export function loadConfig(): AppConfig {
  if (cachedConfig) return cachedConfig;

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // In early prototype mode, log and throw a simple error
    // eslint-disable-next-line no-console
    console.error("Invalid environment configuration", parsed.error.flatten());
    throw new Error("Invalid environment configuration");
  }

  const cfg = parsed.data as unknown as AppConfig;
  cachedConfig = {
    ...cfg,
    PORT: cfg.PORT || 3000
  };

  return cachedConfig;
}

