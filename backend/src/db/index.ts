/**
 * In-memory database layer for MVP.
 * Replace with a real database (Postgres, MongoDB, Firebase) in production.
 */

import type {
  User,
  DailyHabitLog,
  StressLog,
  MedicalRecord,
  Experiment,
  FutureScoreSnapshot
} from "../models/core";

export interface Database {
  users: User[];
  dailyHabitLogs: DailyHabitLog[];
  stressLogs: StressLog[];
  medicalRecords: MedicalRecord[];
  experiments: Experiment[];
  futureScoreSnapshots: FutureScoreSnapshot[];
}

let db: Database = {
  users: [],
  dailyHabitLogs: [],
  stressLogs: [],
  medicalRecords: [],
  experiments: [],
  futureScoreSnapshots: []
};

// User operations
export function createUser(user: User): User {
  db.users.push(user);
  return user;
}

export function getUserById(id: string): User | undefined {
  return db.users.find((u) => u.id === id);
}

export function getAllUsers(): User[] {
  return db.users;
}

// Daily habit log operations
export function createDailyHabitLog(log: DailyHabitLog): DailyHabitLog {
  db.dailyHabitLogs.push(log);
  return log;
}

export function getDailyHabitLogsByUserId(userId: string): DailyHabitLog[] {
  return db.dailyHabitLogs.filter((log) => log.userId === userId);
}

export function getDailyHabitLogsByUserIdAndDateRange(
  userId: string,
  startDate: string,
  endDate: string
): DailyHabitLog[] {
  return db.dailyHabitLogs.filter(
    (log) => log.userId === userId && log.date >= startDate && log.date <= endDate
  );
}

export function updateDailyHabitLog(id: string, updates: Partial<DailyHabitLog>): DailyHabitLog | null {
  const idx = db.dailyHabitLogs.findIndex((log) => log.id === id);
  if (idx === -1) return null;
  db.dailyHabitLogs[idx] = { ...db.dailyHabitLogs[idx], ...updates };
  return db.dailyHabitLogs[idx];
}

// Stress log operations
export function createStressLog(log: StressLog): StressLog {
  db.stressLogs.push(log);
  return log;
}

export function getStressLogsByUserId(userId: string): StressLog[] {
  return db.stressLogs.filter((log) => log.userId === userId);
}

export function getStressLogsByUserIdAndDateRange(
  userId: string,
  startDate: string,
  endDate: string
): StressLog[] {
  return db.stressLogs.filter((log) => {
    const logDate = log.timestamp.slice(0, 10);
    return log.userId === userId && logDate >= startDate && logDate <= endDate;
  });
}

// Medical record operations
export function createMedicalRecord(record: MedicalRecord): MedicalRecord {
  db.medicalRecords.push(record);
  return record;
}

export function getMedicalRecordsByUserId(userId: string): MedicalRecord[] {
  return db.medicalRecords
    .filter((record) => record.userId === userId)
    .sort((a, b) => {
      if (!a.eventDate || !b.eventDate) return 0;
      return new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime();
    });
}

export function getMedicalRecordById(id: string): MedicalRecord | undefined {
  return db.medicalRecords.find((record) => record.id === id);
}

export function updateMedicalRecord(id: string, updates: Partial<MedicalRecord>): MedicalRecord | null {
  const idx = db.medicalRecords.findIndex((record) => record.id === id);
  if (idx === -1) return null;
  db.medicalRecords[idx] = { ...db.medicalRecords[idx], ...updates };
  return db.medicalRecords[idx];
}

// Experiment operations
export function createExperiment(experiment: Experiment): Experiment {
  db.experiments.push(experiment);
  return experiment;
}

export function getExperimentsByUserId(userId: string): Experiment[] {
  return db.experiments.filter((exp) => exp.userId === userId);
}

export function getExperimentById(id: string): Experiment | undefined {
  return db.experiments.find((exp) => exp.id === id);
}

export function updateExperiment(id: string, updates: Partial<Experiment>): Experiment | null {
  const idx = db.experiments.findIndex((exp) => exp.id === id);
  if (idx === -1) return null;
  db.experiments[idx] = { ...db.experiments[idx], ...updates };
  return db.experiments[idx];
}

// Future score snapshot operations
export function createFutureScoreSnapshot(snapshot: FutureScoreSnapshot): FutureScoreSnapshot {
  db.futureScoreSnapshots.push(snapshot);
  return snapshot;
}

export function getFutureScoreSnapshotsByUserId(userId: string): FutureScoreSnapshot[] {
  return db.futureScoreSnapshots
    .filter((s) => s.userId === userId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function getLatestFutureScoreSnapshot(userId: string, horizonYears: number): FutureScoreSnapshot | undefined {
  return db.futureScoreSnapshots
    .filter((s) => s.userId === userId && s.horizonYears === horizonYears)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
}

// Utility: Clear database (for testing)
export function clearDatabase(): void {
  db = {
    users: [],
    dailyHabitLogs: [],
    stressLogs: [],
    medicalRecords: [],
    experiments: [],
    futureScoreSnapshots: []
  };
}

// Utility: Get database state (for debugging)
export function getDatabase(): Database {
  return db;
}
