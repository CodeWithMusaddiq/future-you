import { z } from "zod";
declare const EnvSchema: z.ZodObject<{
    NODE_ENV: z.ZodDefault<z.ZodEnum<["development", "test", "production"]>>;
    PORT: z.ZodDefault<z.ZodEffects<z.ZodEffects<z.ZodString, number, string>, number, string>>;
    DATABASE_URL: z.ZodOptional<z.ZodString>;
    OPENAI_API_KEY: z.ZodOptional<z.ZodString>;
    JWT_SECRET: z.ZodDefault<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    NODE_ENV: "development" | "test" | "production";
    PORT: number;
    JWT_SECRET: string;
    DATABASE_URL?: string | undefined;
    OPENAI_API_KEY?: string | undefined;
}, {
    NODE_ENV?: "development" | "test" | "production" | undefined;
    PORT?: string | undefined;
    DATABASE_URL?: string | undefined;
    OPENAI_API_KEY?: string | undefined;
    JWT_SECRET?: string | undefined;
}>;
export type AppConfig = z.infer<typeof EnvSchema> & {
    PORT: number;
};
export declare function loadConfig(): AppConfig;
export {};
//# sourceMappingURL=env.d.ts.map