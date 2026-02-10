"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.simulateFuture = simulateFuture;
const scoring_1 = require("../utils/scoring");
function simulateFuture(input) {
    return (0, scoring_1.computeBaseFutureScore)(input.userId, input.horizonYears, {
        habits: input.habitsWindow.habits,
        stress: input.habitsWindow.stress
    }, input.medicalRecords);
}
//# sourceMappingURL=futureSimulatorService.js.map