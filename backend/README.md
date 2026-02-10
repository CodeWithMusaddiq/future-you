## FutureYou Backend

Intelligent health reasoning engine for FutureYou.

### Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Express
- **Validation**: Zod

### Key Concepts

- **Models**: `User`, `DailyHabitLog`, `StressLog`, `MedicalRecord`, `Experiment`, `FutureScoreSnapshot`
- **Services**:
  - `futureSimulatorService`: future projections (1 / 5 / 10 / 20 years)
  - `compoundPatternService`: detects compounding sleep–stress–nutrition cycles
- **Routes** (all under `/api`):
  - `/system/health` – basic health check
  - `/simulator/simulate` – interactive future simulator
  - `/logging/daily` – daily habit logs
  - `/stress` – stress logs + compound pattern detection
  - `/medical` – medical record timeline
  - `/insights` – weekly insights + summary snapshot
  - `/experiments` – lifestyle experiments lifecycle

### Getting Started

1. Install dependencies:

```bash
cd backend
npm install
```

2. Run in development:

```bash
npm run dev
```

3. Example: call simulator

```bash
curl -X POST http://localhost:3000/api/simulator/simulate ^
  -H "Content-Type: application/json" ^
  -d "{\"userId\":\"u1\",\"horizonYears\":5,\"habitsWindow\":{\"habits\":[{\"date\":\"2026-02-01\",\"sleepHours\":5.5,\"mealQuality\":\"meh\"}],\"stress\":[{\"timestamp\":\"2026-02-01T09:00:00Z\",\"level\":4}]},\"medicalRecords\":[]}"
```

