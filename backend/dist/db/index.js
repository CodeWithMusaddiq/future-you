"use strict";
/**
 * In-memory database layer for MVP.
 * Replace with a real database (Postgres, MongoDB, Firebase) in production.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUser = createUser;
exports.getUserById = getUserById;
exports.getAllUsers = getAllUsers;
exports.createDailyHabitLog = createDailyHabitLog;
exports.getDailyHabitLogsByUserId = getDailyHabitLogsByUserId;
exports.getDailyHabitLogsByUserIdAndDateRange = getDailyHabitLogsByUserIdAndDateRange;
exports.updateDailyHabitLog = updateDailyHabitLog;
exports.createStressLog = createStressLog;
exports.getStressLogsByUserId = getStressLogsByUserId;
exports.getStressLogsByUserIdAndDateRange = getStressLogsByUserIdAndDateRange;
exports.createMedicalRecord = createMedicalRecord;
exports.getMedicalRecordsByUserId = getMedicalRecordsByUserId;
exports.getMedicalRecordById = getMedicalRecordById;
exports.updateMedicalRecord = updateMedicalRecord;
exports.createExperiment = createExperiment;
exports.getExperimentsByUserId = getExperimentsByUserId;
exports.getExperimentById = getExperimentById;
exports.updateExperiment = updateExperiment;
exports.createFutureScoreSnapshot = createFutureScoreSnapshot;
exports.getFutureScoreSnapshotsByUserId = getFutureScoreSnapshotsByUserId;
exports.getLatestFutureScoreSnapshot = getLatestFutureScoreSnapshot;
exports.clearDatabase = clearDatabase;
exports.getDatabase = getDatabase;
let db = {
    users: [],
    dailyHabitLogs: [],
    stressLogs: [],
    medicalRecords: [],
    experiments: [],
    futureScoreSnapshots: []
};
// User operations
function createUser(user) {
    db.users.push(user);
    return user;
}
function getUserById(id) {
    return db.users.find((u) => u.id === id);
}
function getAllUsers() {
    return db.users;
}
// Daily habit log operations
function createDailyHabitLog(log) {
    db.dailyHabitLogs.push(log);
    return log;
}
function getDailyHabitLogsByUserId(userId) {
    return db.dailyHabitLogs.filter((log) => log.userId === userId);
}
function getDailyHabitLogsByUserIdAndDateRange(userId, startDate, endDate) {
    return db.dailyHabitLogs.filter((log) => log.userId === userId && log.date >= startDate && log.date <= endDate);
}
function updateDailyHabitLog(id, updates) {
    const idx = db.dailyHabitLogs.findIndex((log) => log.id === id);
    if (idx === -1)
        return null;
    db.dailyHabitLogs[idx] = { ...db.dailyHabitLogs[idx], ...updates };
    return db.dailyHabitLogs[idx];
}
// Stress log operations
function createStressLog(log) {
    db.stressLogs.push(log);
    return log;
}
function getStressLogsByUserId(userId) {
    return db.stressLogs.filter((log) => log.userId === userId);
}
function getStressLogsByUserIdAndDateRange(userId, startDate, endDate) {
    return db.stressLogs.filter((log) => {
        const logDate = log.timestamp.slice(0, 10);
        return log.userId === userId && logDate >= startDate && logDate <= endDate;
    });
}
// Medical record operations
function createMedicalRecord(record) {
    db.medicalRecords.push(record);
    return record;
}
function getMedicalRecordsByUserId(userId) {
    return db.medicalRecords
        .filter((record) => record.userId === userId)
        .sort((a, b) => {
        if (!a.eventDate || !b.eventDate)
            return 0;
        return new Date(b.eventDate).getTime() - new Date(a.eventDate).getTime();
    });
}
function getMedicalRecordById(id) {
    return db.medicalRecords.find((record) => record.id === id);
}
function updateMedicalRecord(id, updates) {
    const idx = db.medicalRecords.findIndex((record) => record.id === id);
    if (idx === -1)
        return null;
    db.medicalRecords[idx] = { ...db.medicalRecords[idx], ...updates };
    return db.medicalRecords[idx];
}
// Experiment operations
function createExperiment(experiment) {
    db.experiments.push(experiment);
    return experiment;
}
function getExperimentsByUserId(userId) {
    return db.experiments.filter((exp) => exp.userId === userId);
}
function getExperimentById(id) {
    return db.experiments.find((exp) => exp.id === id);
}
function updateExperiment(id, updates) {
    const idx = db.experiments.findIndex((exp) => exp.id === id);
    if (idx === -1)
        return null;
    db.experiments[idx] = { ...db.experiments[idx], ...updates };
    return db.experiments[idx];
}
// Future score snapshot operations
function createFutureScoreSnapshot(snapshot) {
    db.futureScoreSnapshots.push(snapshot);
    return snapshot;
}
function getFutureScoreSnapshotsByUserId(userId) {
    return db.futureScoreSnapshots
        .filter((s) => s.userId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
function getLatestFutureScoreSnapshot(userId, horizonYears) {
    return db.futureScoreSnapshots
        .filter((s) => s.userId === userId && s.horizonYears === horizonYears)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
}
// Utility: Clear database (for testing)
function clearDatabase() {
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
function getDatabase() {
    return db;
}
//# sourceMappingURL=index.js.map