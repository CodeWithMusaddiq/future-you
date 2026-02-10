export type Gender = "male" | "female" | "other";
export interface User {
    id: string;
    createdAt: Date;
    updatedAt: Date;
    email?: string;
    passwordHash?: string;
    age: number;
    gender: Gender;
    baselineHealthNotes?: string;
}
export interface DailyHabitLog {
    id: string;
    userId: string;
    date: string;
    sleepHours?: number;
    sleepQuality?: number;
    feltRested?: boolean;
    exerciseFrequency?: "none" | "light" | "moderate" | "intense";
    mealQuality?: "poor" | "meh" | "good" | "great";
}
export type StressLevel = 1 | 2 | 3 | 4 | 5;
export interface StressLog {
    id: string;
    userId: string;
    timestamp: string;
    level: StressLevel;
    trigger?: "work" | "relationships" | "health" | "money" | "other";
}
export interface MedicalRecord {
    id: string;
    userId: string;
    uploadedAt: string;
    sourceFileName: string;
    sourceFilePath: string;
    summary: string;
    plainLanguageSummary: string;
    structuredFindings: Record<string, unknown>;
    citedSources: Array<{
        page?: number;
        snippet?: string;
    }>;
    eventDate?: string;
}
export interface Experiment {
    id: string;
    userId: string;
    name: string;
    description: string;
    focusHabit: "sleep" | "stress" | "exercise" | "nutrition" | "other";
    targetChange: string;
    hypothesis: string;
    startDate: string;
    endDate?: string;
    status: "planned" | "running" | "completed" | "cancelled";
    predictedImpact: {
        futureScoreDelta?: number;
        stressDropPercent?: number;
    };
    actualImpact?: {
        futureScoreDelta?: number;
        stressDropPercent?: number;
    };
}
export interface FutureScoreSnapshot {
    id: string;
    userId: string;
    createdAt: string;
    horizonYears: number;
    physicalHealth: number;
    mentalResilience: number;
    energyLevels: number;
    riskLevel: "low" | "moderate" | "high";
    explanation: string;
}
//# sourceMappingURL=core.d.ts.map