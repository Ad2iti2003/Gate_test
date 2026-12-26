# GATEPulse — GATE 2027 Preparation Platform

Full-stack GATE CS & DA preparation platform with:
- **Year-wise Syllabi**: `GATE_2027` (IIT Madras revised edition — default active) and `GATE_2026` (archived for comparison & historical PYQs).
- **PYQ Database & Recruitment Pools**: Strictly separated `PYQ`, `AI_GENERATED`, `ISRO`, `PSU`, and `RAILWAY` source classifications with KaTeX math rendering and step-by-step solutions.
- **Concept-Based AI Question Generator (`ai_service/`)**: Python + Pydantic + **SymPy deterministic verification** + token-shingle similarity checker + optional live OpenAI LLM integration (`OPENAI_API_KEY`). All generated questions enter `PENDING` admin review before entering official mock pools.
- **70:30 Automatic Mock Test Engine**: Generates balanced full-length, subject-wise, and adaptive weak-topic tests honoring exact GATE marking rules (`MCQ`: `-1/3` for 1M, `-2/3` for 2M; `MSQ` & `NAT`: `0` negative marking).
- **Authentic TCS iON / DigiALM GATE CBT Exam Interface**: 3-hour countdown timer, 5-state official question palette shapes, General Aptitude / Core tabs, virtual scientific calculator, NAT on-screen numerical keypad, full-screen mode, keyboard navigation, auto-save, auto-submit, and post-test **AI Performance Analyst** + **AI Tutor**.
- **Admin Panel**: Pending AI question approval queue, bulk CSV importer, reported error resolution, and exam overview.

## Quick Start (3 terminals)

```powershell
# 1. Start the Python AI & SymPy Verification Service (port 8000)
npm run dev:ai

# 2. Start the Node.js + Express API Backend (port 4000, auto-seeds DB)
npm run dev:backend

# 3. Start the Next.js 15 Frontend (port 3000)
npm run dev:frontend
```

Open http://localhost:3000

## Architecture

- **`frontend/`**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, KaTeX, Recharts, Lucide React.
- **`backend/`**: Node.js + Express.js API with persistent zero-setup JSON store mirroring all 14 MongoDB/Mongoose collections (`backend/src/db/mongooseModels.js`) and Redis cache adapter (`backend/src/db/redisAdapter.js`).
- **`ai_service/`**: Python 3.11 + Pydantic v2 + SymPy service (`server.py` runs zero-dependency right out of the box; `fastapi_app.py` provides the FastAPI production entrypoint).

## Demo Credentials

- **Student**: `aditi@gatepulse.in` / `gate2027`
- **Admin**: `admin@gatepulse.in` / `gate2027`

## Re-seed Database

```powershell
npm run seed
```
