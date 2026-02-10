/**
 * In-memory database layer for MVP.
 * Replace with a real database (Postgres, MongoDB, Firebase) in production.
 */
import type { User, DailyHabitLog, StressLog, MedicalRecord, Experiment, FutureScoreSnapshot } from "../models/core";
export interface Database {
    users: User[];
    dailyHabitLogs: DailyHabitLog[];
    stressLogs: StressLog[];
    medicalRecords: MedicalRecord[];
    experiments: Experiment[];
    futureScoreSnapshots: FutureScoreSnapshot[];
}
export declare function createUser(user: User): User;
export declare function getUserById(id: string): User | undefined;
export declare function getAllUsers(): User[];
export declare function createDailyHabitLog(log: DailyHabitLog): DailyHabitLog;
export declare function getDailyHabitLogsByUserId(userId: string): DailyHabitLog[];
export declare function getDailyHabitLogsByUserIdAndDateRange(userId: string, startDate: string, endDate: string): DailyHabitLog[];
export declare function updateDailyHabitLog(id: string, updates: Partial<DailyHabitLog>): DailyHabitLog | null;
export declare function createStressLog(log: StressLog): StressLog;
export declare function getStressLogsByUserId(userId: string): StressLog[];
export declare function getStressLogsByUserIdAndDateRange(userId: string, startDate: string, endDate: string): StressLog[];
export declare function createMedicalRecord(record: MedicalRecord): MedicalRecord;
export declare function getMedicalRecordsByUserId(userId: string): MedicalRecord[];
export declare function getMedicalRecordById(id: string): MedicalRecord | undefined;
export declare function updateMedicalRecord(id: string, updates: Partial<MedicalRecord>): MedicalRecord | null;
export declare function createExperiment(experiment: Experiment): Experiment;
export declare function getExperimentsByUserId(userId: string): Experiment[];
export declare function getExperimentById(id: string): Experiment | undefined;
export declare function updateExperiment(id: string, updates: Partial<Experiment>): Experiment | null;
export declare function createFutureScoreSnapshot(snapshot: FutureScoreSnapshot): FutureScoreSnapshot;
export declare function getFutureScoreSnapshotsByUserId(userId: string): FutureScoreSnapshot[];
export declare function getLatestFutureScoreSnapshot(userId: string, horizonYears: number): FutureScoreSnapshot | undefined;
export declare function clearDatabase(): void;
export declare function getDatabase(): Database;
//# sourceMappingURL=index.d.ts.map