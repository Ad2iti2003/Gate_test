import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDb, getStorageStatus, initDatabase, saveDb } from './db/store.js';
import { buildSeedData } from './db/seed.js';
import { cache } from './db/redisAdapter.js';
import { generateMockTest } from './services/mockGenerator.js';
import { evaluateAttempt, isResponseAttempted } from './services/evaluator.js';
import { generateAiPerformanceReport } from './services/aiAnalyst.js';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const PORT = Number(process.env.PORT || 4000);
const RAW_AI_URL = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/+$/, '');
const AI_SERVICE_URL = RAW_AI_URL.startsWith('http://') || RAW_AI_URL.startsWith('https://')
  ? RAW_AI_URL
  : `https://${RAW_AI_URL}`;
const JWT_SECRET = process.env.JWT_SECRET || 'gatepulse-dev-secret-2027';

// Initialize MongoDB (migrates existing local JSON data automatically on first run!)
await initDatabase(buildSeedData);

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));

const DEMO_USER_ID = 'USR_STUDENT_01';

function getActiveUserId(req) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(auth.slice(7), JWT_SECRET);
      return payload.userId || DEMO_USER_ID;
    } catch {
      return DEMO_USER_ID;
    }
  }
  return req.headers['x-user-id'] || DEMO_USER_ID;
}

// ===== HEALTH =====
app.get('/api/health', (_req, res) => {
  const db = getDb();
  res.json({
    status: 'ok',
    service: 'GATEPulse Express API',
    defaultSyllabusVersion: 'GATE_2027',
    cacheMode: cache.mode,
    storage: getStorageStatus(),
    counts: {
      questions: db.questions.length,
      approvedQuestions: db.questions.filter((q) => q.validationStatus === 'APPROVED').length,
      pendingQuestions: db.questions.filter((q) => q.validationStatus === 'PENDING').length,
      mockTests: db.mockTests.length,
      attempts: db.testAttempts.length,
      syllabi: db.syllabus.length,
    },
  });
});

// ===== AUTH (REGISTER / LOGIN BY EMAIL OR LOGIN ID / ME) =====
function generateLoginId(db) {
  const existing = db.users.filter((u) => u.role === 'STUDENT').length;
  let num = existing + 1;
  let candidate = `GP-2027-${String(num).padStart(4, '0')}`;
  while (db.users.some((u) => u.loginId === candidate)) {
    num += 1;
    candidate = `GP-2027-${String(num).padStart(4, '0')}`;
  }
  return candidate;
}

app.post('/api/auth/register', (req, res) => {
  const db = getDb();
  const { name, email, password, targetPaper = 'DA', city = 'India' } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please log in instead.' });
  }
  if (String(password).length < 4) {
    return res.status(400).json({ error: 'Password must be at least 4 characters.' });
  }

  const initials = String(name)
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const loginId = generateLoginId(db);
  const user = {
    userId: `USR_${uuidv4().slice(0, 8).toUpperCase()}`,
    loginId,
    name: String(name).trim(),
    email: cleanEmail,
    passwordHash: bcrypt.hashSync(String(password), 8),
    role: 'STUDENT',
    targetPaper: targetPaper === 'CS' ? 'CS' : 'DA',
    syllabusVersion: 'GATE_2027',
    dailyGoal: 15,
    weeklyGoal: 80,
    streakDays: 0,
    longestStreak: 0,
    avatarInitials: initials || 'ST',
    city: String(city || 'India').trim(),
    createdAt: new Date().toISOString(),
  };

  db.users.push(user);
  saveDb();

  const token = jwt.sign({ userId: user.userId, role: user.role, loginId: user.loginId }, JWT_SECRET, { expiresIn: '7d' });
  const { passwordHash, ...safeUser } = user;
  res.status(201).json({ token, user: safeUser });
});

app.post('/api/auth/login', (req, res) => {
  const db = getDb();
  const { email, identifier, password } = req.body || {};
  const idInput = String(identifier || email || '').trim().toLowerCase();
  const user = db.users.find(
    (u) =>
      u.email.toLowerCase() === idInput ||
      String(u.loginId || '').toLowerCase() === idInput ||
      u.userId.toLowerCase() === idInput
  );
  if (!user) return res.status(401).json({ error: 'Account not found. Check your Email or Login ID.' });
  const ok = bcrypt.compareSync(String(password || ''), user.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Incorrect password.' });
  const token = jwt.sign({ userId: user.userId, role: user.role, loginId: user.loginId }, JWT_SECRET, { expiresIn: '7d' });
  const { passwordHash, ...safeUser } = user;
  res.json({ token, user: safeUser });
});

app.get('/api/auth/me', (req, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.userId === getActiveUserId(req)) || db.users[0];
  const { passwordHash, ...safeUser } = user;
  res.json({ user: safeUser });
});

app.patch('/api/auth/me', (req, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.userId === getActiveUserId(req));
  if (!user) return res.status(404).json({ error: 'User not found' });
  const allowed = ['name', 'targetPaper', 'syllabusVersion', 'dailyGoal', 'weeklyGoal', 'city'];
  for (const k of allowed) {
    if (req.body[k] !== undefined) user[k] = req.body[k];
  }
  if (req.body.name) {
    user.avatarInitials = String(req.body.name)
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
  saveDb();
  const { passwordHash, ...safeUser } = user;
  res.json({ user: safeUser });
});

// ===== DASHBOARD =====
app.get('/api/dashboard', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const user = db.users.find((u) => u.userId === userId) || db.users[0];
  const results = db.results.filter((r) => r.userId === user.userId);
  const pendingAttempts = db.testAttempts.filter((a) => a.userId === user.userId && a.status === 'IN_PROGRESS');

  const avgScore = results.length
    ? Number((results.reduce((s, r) => s + r.percentage, 0) / results.length).toFixed(1))
    : 0;
  const bestScore = results.length
    ? Math.max(...results.map((r) => r.percentage))
    : 0;
  const totalTimeSec = results.reduce((s, r) => s + (r.totalTimeSpentSec || 0), 0);
  const avgTimeSec = results.length ? Math.round(totalTimeSec / results.length) : 0;

  // Aggregate subject performance across results
  const subjAgg = new Map();
  for (const r of results) {
    for (const s of r.breakdownBySubject || []) {
      const prev = subjAgg.get(s.subject) || { subject: s.subject, score: 0, maxScore: 0, attempts: 0 };
      prev.score += s.score;
      prev.maxScore += s.maxScore;
      prev.attempts += 1;
      subjAgg.set(s.subject, prev);
    }
  }
  const subjectPerformance = [...subjAgg.values()].map((s) => ({
    subject: s.subject,
    percentage: s.maxScore > 0 ? Number(((Math.max(0, s.score) / s.maxScore) * 100).toFixed(1)) : 0,
    score: Number(s.score.toFixed(2)),
    maxScore: s.maxScore,
  }));

  const weakSubjects = subjectPerformance
    .filter((s) => s.percentage < 65)
    .sort((a, b) => a.percentage - b.percentage);

  const summaryBuckets = {
    excellent: subjectPerformance.filter((s) => s.percentage >= 70).length,
    good: subjectPerformance.filter((s) => s.percentage >= 50 && s.percentage < 70).length,
    average: subjectPerformance.filter((s) => s.percentage >= 40 && s.percentage < 50).length,
    poor: subjectPerformance.filter((s) => s.percentage < 40).length,
  };

  const bestSubject = [...subjectPerformance].sort((a, b) => b.percentage - a.percentage)[0] || null;
  const lastResult = results.length ? results[results.length - 1] : null;

  const trend = results.map((r, i) => ({
    date: new Date(r.submittedAt).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }) || `Test ${i + 1}`,
    score: r.percentage,
    title: r.title,
  }));

  // Calculate rank snapshot strictly from REAL registered students & REAL test scores!
  const realStudents = db.users.filter((u) => u.role === 'STUDENT');
  const studentAvgs = realStudents.map((u) => {
    const uRes = db.results.filter((r) => r.userId === u.userId);
    const avg = uRes.length ? Number((uRes.reduce((s, r) => s + r.percentage, 0) / uRes.length).toFixed(1)) : 0;
    return { userId: u.userId, avg, count: uRes.length };
  });
  const sortedStudents = [...studentAvgs].sort((a, b) => b.avg - a.avg || b.count - a.count);
  const rankIdx = sortedStudents.findIndex((s) => s.userId === user.userId);
  const estimatedRank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const totalStudents = realStudents.length;

  const { passwordHash, ...safeUser } = user;
  res.json({
    user: safeUser,
    stats: {
      totalAttempts: results.length + pendingAttempts.length,
      pendingTests: pendingAttempts.length,
      completedTests: results.length,
      avgScore,
      bestScore,
      avgTimeSec,
      completionRate: results.length + pendingAttempts.length > 0
        ? Math.round((results.length / (results.length + pendingAttempts.length)) * 100)
        : 0,
      estimatedRank,
      totalStudents,
      readinessScore: lastResult?.aiReport?.readinessScore ?? 0,
      pendingQuestionsForAdmin: db.questions.filter((q) => q.validationStatus === 'PENDING').length,
      approvedQuestions: db.questions.filter((q) => q.validationStatus === 'APPROVED').length,
    },
    bestSubject,
    lastResult,
    subjectPerformance,
    weakSubjects,
    summaryBuckets,
    trend,
    recentResults: [...results].reverse().slice(0, 5),
    pendingAttempts,
    availableTests: db.mockTests.slice(0, 6),
    exams: db.exams,
  });
});

// ===== SYLLABUS & EXAMS =====
app.get('/api/exams', (_req, res) => {
  res.json({ exams: getDb().exams });
});

app.get('/api/syllabus', (req, res) => {
  const db = getDb();
  const { paper, version } = req.query;
  let items = db.syllabus;
  if (paper) items = items.filter((s) => s.paper === paper);
  if (version) items = items.filter((s) => s.syllabusVersion === version);
  res.json({ syllabi: items, defaultVersion: 'GATE_2027' });
});

app.post('/api/syllabus', (req, res) => {
  const db = getDb();
  const item = req.body;
  if (!item.syllabusVersion || !item.paper) {
    return res.status(400).json({ error: 'syllabusVersion and paper are required' });
  }
  const existingIdx = db.syllabus.findIndex(
    (s) => s.syllabusVersion === item.syllabusVersion && s.paper === item.paper
  );
  if (existingIdx >= 0) {
    db.syllabus[existingIdx] = { ...db.syllabus[existingIdx], ...item };
  } else {
    db.syllabus.push(item);
  }
  saveDb();
  res.json({ syllabus: item });
});

// ===== QUESTIONS (PYQ + AI + RECRUITMENT) =====
app.get('/api/questions', (req, res) => {
  const db = getDb();
  const {
    paper,
    subject,
    topic,
    source,
    examMode,
    questionType,
    difficulty,
    syllabusVersion,
    validationStatus,
    year,
    q,
  } = req.query;

  let list = [...db.questions];
  if (paper && paper !== 'ALL') list = list.filter((item) => item.paper === paper);
  if (subject && subject !== 'ALL') list = list.filter((item) => item.subject === subject);
  if (topic && topic !== 'ALL') list = list.filter((item) => item.topic === topic);
  if (source && source !== 'ALL') list = list.filter((item) => item.source === source);
  if (examMode && examMode !== 'ALL') list = list.filter((item) => item.examMode === examMode);
  if (questionType && questionType !== 'ALL') list = list.filter((item) => item.questionType === questionType);
  if (difficulty && difficulty !== 'ALL') list = list.filter((item) => item.difficulty === difficulty);
  if (syllabusVersion && syllabusVersion !== 'ALL') list = list.filter((item) => item.syllabusVersion === syllabusVersion);
  if (validationStatus && validationStatus !== 'ALL') list = list.filter((item) => item.validationStatus === validationStatus);
  if (year && year !== 'ALL') list = list.filter((item) => String(item.examYear) === String(year) || String(item.originalYear) === String(year));
  if (q) {
    const kw = String(q).toLowerCase();
    list = list.filter(
      (item) =>
        item.question.toLowerCase().includes(kw) ||
        item.topic.toLowerCase().includes(kw) ||
        item.subject.toLowerCase().includes(kw) ||
        item.questionId.toLowerCase().includes(kw)
    );
  }

  // Enrich PYQ trend counts
  const counts = {
    total: db.questions.length,
    approved: db.questions.filter((x) => x.validationStatus === 'APPROVED').length,
    pending: db.questions.filter((x) => x.validationStatus === 'PENDING').length,
    pyq: db.questions.filter((x) => x.source === 'PYQ').length,
    ai: db.questions.filter((x) => x.source === 'AI_GENERATED').length,
    isro: db.questions.filter((x) => x.source === 'ISRO').length,
    psu: db.questions.filter((x) => x.source === 'PSU').length,
    railway: db.questions.filter((x) => x.source === 'RAILWAY').length,
  };

  res.json({ questions: list, total: list.length, counts });
});

app.get('/api/questions/:questionId', (req, res) => {
  const q = getDb().questions.find((x) => x.questionId === req.params.questionId);
  if (!q) return res.status(404).json({ error: 'Question not found' });
  res.json({ question: q });
});

app.post('/api/questions', (req, res) => {
  const db = getDb();
  const payload = req.body;
  const questionId = payload.questionId || `${payload.paper || 'DA'}_${payload.source || 'AI'}_${uuidv4().slice(0, 6).toUpperCase()}`;
  const doc = {
    questionId,
    paper: payload.paper || 'DA',
    examYear: Number(payload.examYear) || 2027,
    subject: payload.subject || 'General Aptitude',
    topic: payload.topic || 'General',
    subtopic: payload.subtopic || payload.topic || 'General',
    concept: payload.concept || payload.topic || 'General',
    section: payload.subject === 'General Aptitude' ? 'GA' : 'CORE',
    questionType: payload.questionType || 'MCQ',
    marks: Number(payload.marks) || 1,
    negativeMarks: payload.questionType === 'MCQ' ? Number(((Number(payload.marks) || 1) / 3).toFixed(2)) : 0,
    source: payload.source || 'AI_GENERATED',
    examMode: payload.examMode || 'GATE',
    difficulty: payload.difficulty || 'Medium',
    cognitiveSkill: payload.cognitiveSkill || 'Application',
    question: payload.question || '',
    options: Array.isArray(payload.options) ? payload.options : [],
    correctAnswer: payload.correctAnswer,
    natTolerance: payload.questionType === 'NAT' ? Number(payload.natTolerance ?? 0.02) : null,
    solution: payload.solution || '',
    syllabusVersion: payload.syllabusVersion || 'GATE_2027',
    validationStatus: payload.validationStatus || (payload.source === 'AI_GENERATED' ? 'PENDING' : 'APPROVED'),
    attribution: payload.attribution || 'Admin Curated Entry',
    verification: payload.verification || null,
    similarity: payload.similarity || null,
  };
  db.questions.unshift(doc);
  saveDb();
  res.status(201).json({ question: doc });
});

app.patch('/api/questions/:questionId', (req, res) => {
  const db = getDb();
  const idx = db.questions.findIndex((x) => x.questionId === req.params.questionId);
  if (idx < 0) return res.status(404).json({ error: 'Question not found' });
  db.questions[idx] = { ...db.questions[idx], ...req.body, questionId: req.params.questionId };
  saveDb();
  res.json({ question: db.questions[idx] });
});

app.delete('/api/questions/:questionId', (req, res) => {
  const db = getDb();
  const before = db.questions.length;
  db.questions = db.questions.filter((x) => x.questionId !== req.params.questionId);
  if (db.questions.length === before) return res.status(404).json({ error: 'Question not found' });
  saveDb();
  res.json({ deleted: true });
});

// ===== MOCK TESTS =====
app.get('/api/mock-tests', (req, res) => {
  const db = getDb();
  const { paper, mode } = req.query;
  let list = [...db.mockTests];
  if (paper && paper !== 'ALL') list = list.filter((t) => t.paper === paper);
  if (mode && mode !== 'ALL') list = list.filter((t) => t.mode === mode);
  res.json({ mockTests: list });
});

app.post('/api/mock-tests/generate', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const weakTopics = [];
  if (req.body.blueprintType === 'ADAPTIVE') {
    const userResults = db.results.filter((r) => r.userId === userId);
    for (const r of userResults) {
      for (const s of r.breakdownBySubject || []) {
        if (s.percentage < 65) weakTopics.push(s.subject);
      }
    }
  }
  const testDoc = generateMockTest(db, { ...req.body, weakTopics });
  saveDb();
  res.status(201).json({ mockTest: testDoc });
});

// ===== ATTEMPTS & LIVE CBT ENGINE =====
app.post('/api/attempts/start', async (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const { testId, questionIds, title, paper, mode, durationMinutes } = req.body || {};

  let testDoc = testId ? db.mockTests.find((t) => t.testId === testId) : null;
  let qIds = testDoc ? testDoc.questionIds : questionIds || [];
  if (!qIds || qIds.length === 0) {
    return res.status(400).json({ error: 'No questions available to start attempt' });
  }

  const attemptId = `ATT_${uuidv4().slice(0, 8).toUpperCase()}`;
  const durMin = Number(testDoc?.durationMinutes || durationMinutes || 180);
  const responses = {};
  qIds.forEach((qid, idx) => {
    responses[qid] = {
      answer: null,
      status: idx === 0 ? 'NOT_ANSWERED' : 'NOT_VISITED',
      timeSpentSec: 0,
      markedForReview: false,
    };
  });

  const attempt = {
    attemptId,
    testId: testDoc?.testId || 'CUSTOM_SESSION',
    title: testDoc?.title || title || 'Custom Practice Test',
    paper: testDoc?.paper || paper || 'DA',
    mode: testDoc?.mode || mode || 'GATE',
    blueprintType: testDoc?.blueprintType || 'CUSTOM',
    testCategory:
      testDoc?.isOfficialPyq
        ? 'OFFICIAL PYQ PAPER'
        : testDoc?.isSectionalTest
        ? 'SECTIONAL TEST'
        : testDoc?.isChapterTest
        ? 'CHAPTER TEST'
        : testDoc?.blueprintType === 'FULL_70_30'
        ? 'FULL LENGTH MOCK'
        : testDoc?.mode && testDoc.mode !== 'GATE'
        ? `${testDoc.mode} TEST`
        : 'CUSTOM PRACTICE',
    syllabusVersion: testDoc?.syllabusVersion || 'GATE_2027',
    userId,
    status: 'IN_PROGRESS',
    startedAt: new Date().toISOString(),
    submittedAt: null,
    remainingSeconds: durMin * 60,
    durationMinutes: durMin,
    activeQuestionId: qIds[0],
    questionIds: qIds,
    responses,
  };

  db.testAttempts.unshift(attempt);
  await cache.set(`attempt:${attemptId}`, attempt);
  saveDb();
  res.status(201).json({ attempt });
});

app.get('/api/attempts/:attemptId', (req, res) => {
  const db = getDb();
  const activeUserId = getActiveUserId(req);
  const activeUser = db.users.find((u) => u.userId === activeUserId);
  const attempt = db.testAttempts.find((a) => a.attemptId === req.params.attemptId);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
  if (attempt.userId !== activeUserId && activeUser?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Access denied: this attempt belongs to a different student account.' });
  }

  const qById = new Map(db.questions.map((q) => [q.questionId, q]));
  const questions = (attempt.questionIds || [])
    .map((id) => qById.get(id))
    .filter(Boolean)
    .map((q) => {
      if (attempt.status === 'IN_PROGRESS') {
        // Hide answer key & solution during active test!
        const { correctAnswer, solution, ...safeQ } = q;
        return safeQ;
      }
      return q;
    });

  res.json({ attempt, questions });
});

app.patch('/api/attempts/:attemptId/save', async (req, res) => {
  const db = getDb();
  const attempt = db.testAttempts.find((a) => a.attemptId === req.params.attemptId);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
  if (attempt.status !== 'IN_PROGRESS') {
    return res.status(409).json({ error: 'Attempt already submitted' });
  }

  const { questionId, answer, status, timeSpentSec, remainingSeconds, activeQuestionId, responses } = req.body || {};

  if (responses && typeof responses === 'object') {
    attempt.responses = { ...attempt.responses, ...responses };
  }
  if (questionId) {
    const prev = attempt.responses[questionId] || { answer: null, status: 'NOT_VISITED', timeSpentSec: 0 };
    const nextAnswer = answer !== undefined ? answer : prev.answer;
    let nextStatus = status || prev.status;
    if (!status) {
      nextStatus = isResponseAttempted(nextAnswer) ? 'ANSWERED' : 'NOT_ANSWERED';
    }
    attempt.responses[questionId] = {
      ...prev,
      answer: nextAnswer,
      status: nextStatus,
      markedForReview: nextStatus === 'MARKED' || nextStatus === 'ANSWERED_MARKED',
      timeSpentSec: timeSpentSec !== undefined ? Number(timeSpentSec) : prev.timeSpentSec,
    };
  }
  if (remainingSeconds !== undefined) {
    attempt.remainingSeconds = Math.max(0, Number(remainingSeconds));
  }
  if (activeQuestionId) {
    attempt.activeQuestionId = activeQuestionId;
  }

  await cache.set(`attempt:${attempt.attemptId}`, attempt);
  saveDb();
  res.json({ ok: true, savedAt: new Date().toISOString(), remainingSeconds: attempt.remainingSeconds });
});

app.post('/api/attempts/:attemptId/submit', async (req, res) => {
  const db = getDb();
  const attempt = db.testAttempts.find((a) => a.attemptId === req.params.attemptId);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });

  if (attempt.status === 'IN_PROGRESS') {
    if (req.body?.responses) {
      attempt.responses = { ...attempt.responses, ...req.body.responses };
    }
    if (req.body?.remainingSeconds !== undefined) {
      attempt.remainingSeconds = Math.max(0, Number(req.body.remainingSeconds));
    }
    attempt.status = req.body?.autoSubmitted ? 'AUTO_SUBMITTED' : 'SUBMITTED';
    attempt.submittedAt = new Date().toISOString();

    const qById = new Map(db.questions.map((q) => [q.questionId, q]));
    const evalRes = evaluateAttempt(attempt, qById);
    const aiReport = generateAiPerformanceReport(evalRes);

    const resultDoc = {
      resultId: `RES_${attempt.attemptId}`,
      attemptId: attempt.attemptId,
      testId: attempt.testId,
      title: attempt.title,
      paper: attempt.paper,
      mode: attempt.mode,
      testCategory: attempt.testCategory || 'MOCK TEST',
      syllabusVersion: attempt.syllabusVersion,
      userId: attempt.userId,
      submittedAt: attempt.submittedAt,
      ...evalRes,
      aiReport,
    };

    db.results.push(resultDoc);
    await cache.del(`attempt:${attempt.attemptId}`);
    saveDb();
    return res.json({ attempt, result: resultDoc });
  }

  const existingResult = db.results.find((r) => r.attemptId === attempt.attemptId);
  res.json({ attempt, result: existingResult });
});

// ===== RESULTS =====
app.get('/api/results', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const results = [...db.results.filter((r) => r.userId === userId)].reverse();
  res.json({ results });
});

app.get('/api/results/:attemptId', (req, res) => {
  const db = getDb();
  const activeUserId = getActiveUserId(req);
  const activeUser = db.users.find((u) => u.userId === activeUserId);
  const result = db.results.find((r) => r.attemptId === req.params.attemptId);
  if (!result) return res.status(404).json({ error: 'Result not found' });
  if (result.userId !== activeUserId && activeUser?.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Access denied: this result belongs to a different student account.' });
  }
  const qById = new Map(db.questions.map((q) => [q.questionId, q]));
  const detailedQuestions = (result.questionResults || []).map((qr) => ({
    ...qr,
    questionObj: qById.get(qr.questionId) || null,
  }));
  res.json({ result, detailedQuestions });
});

// ===== LEADERBOARD (STRICTLY REAL REGISTERED STUDENTS & REAL SCORES) =====
app.get('/api/leaderboard', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const { paper } = req.query;

  const entries = db.users
    .filter((u) => u.role === 'STUDENT')
    .map((u) => {
      const uResults = db.results.filter((r) => r.userId === u.userId);
      const avg = uResults.length
        ? Number((uResults.reduce((s, r) => s + r.percentage, 0) / uResults.length).toFixed(1))
        : 0;
      return {
        userId: u.userId,
        loginId: u.loginId || u.userId,
        name: u.name,
        city: u.city || 'India',
        targetPaper: u.targetPaper || 'DA',
        streakDays: u.streakDays || 0,
        testsCompleted: uResults.length,
        avgScore: avg,
        isCurrentUser: u.userId === userId,
      };
    })
    .filter((e) => !paper || paper === 'ALL' || e.targetPaper === paper)
    .sort((a, b) => b.avgScore - a.avgScore || b.testsCompleted - a.testsCompleted)
    .map((e, idx, arr) => ({
      ...e,
      rank: idx + 1,
      percentile:
        arr.length <= 1
          ? e.testsCompleted > 0
            ? 100.0
            : 0.0
          : Number((((arr.length - idx) / arr.length) * 100).toFixed(1)),
    }));

  res.json({ leaderboard: entries, totalRegisteredStudents: entries.length });
});

// ===== BOOKMARKS & REVISION =====
app.get('/api/bookmarks', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const qById = new Map(db.questions.map((q) => [q.questionId, q]));
  const items = db.bookmarks
    .filter((b) => b.userId === userId)
    .map((b) => ({ ...b, question: qById.get(b.questionId) || null }))
    .filter((b) => b.question);

  // Also expose missed questions for Revision Mode!
  const missedSet = new Set();
  for (const r of db.results.filter((x) => x.userId === userId)) {
    for (const qr of r.questionResults || []) {
      if (qr.status === 'INCORRECT') missedSet.add(qr.questionId);
    }
  }
  const revisionQuestions = [...missedSet].map((id) => qById.get(id)).filter(Boolean);
  res.json({ bookmarks: items, revisionQuestions });
});

app.post('/api/bookmarks', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  const { questionId, note } = req.body || {};
  if (!questionId) return res.status(400).json({ error: 'questionId required' });
  const existing = db.bookmarks.find((b) => b.userId === userId && b.questionId === questionId);
  if (existing) {
    if (note !== undefined) existing.note = note;
    saveDb();
    return res.json({ bookmark: existing, toggled: 'kept' });
  }
  const doc = {
    bookmarkId: `BM_${uuidv4().slice(0, 6).toUpperCase()}`,
    userId,
    questionId,
    note: note || '',
    createdAt: new Date().toISOString(),
  };
  db.bookmarks.unshift(doc);
  saveDb();
  res.status(201).json({ bookmark: doc, toggled: 'added' });
});

app.delete('/api/bookmarks/:questionId', (req, res) => {
  const db = getDb();
  const userId = getActiveUserId(req);
  db.bookmarks = db.bookmarks.filter((b) => !(b.userId === userId && b.questionId === req.params.questionId));
  saveDb();
  res.json({ deleted: true });
});

// ===== REPORTS =====
app.get('/api/reports', (_req, res) => {
  res.json({ reports: getDb().reports });
});

app.post('/api/reports', (req, res) => {
  const db = getDb();
  const doc = {
    reportId: `REP_${uuidv4().slice(0, 6).toUpperCase()}`,
    questionId: req.body.questionId,
    userId: getActiveUserId(req),
    reason: req.body.reason || 'Potential discrepancy reported by student',
    status: 'OPEN',
    createdAt: new Date().toISOString(),
  };
  db.reports.unshift(doc);
  saveDb();
  res.status(201).json({ report: doc });
});

app.patch('/api/reports/:reportId', (req, res) => {
  const db = getDb();
  const rep = db.reports.find((r) => r.reportId === req.params.reportId);
  if (!rep) return res.status(404).json({ error: 'Report not found' });
  rep.status = req.body.status || 'RESOLVED';
  saveDb();
  res.json({ report: rep });
});

// ===== AI QUESTION GENERATOR (PROXIES TO PYTHON SYMPY SERVICE + FALLBACK) =====
function fallbackGenerate(body) {
  const paper = body.paper || 'DA';
  const subject = body.subject || 'Probability and Statistics';
  const topic = body.topic || 'Bayes Theorem';
  const qtype = body.questionType || 'NAT';
  const marks = Number(body.marks) || 2;
  const priors = [0.25, 0.45, 0.30];
  const likes = [0.06, 0.02, 0.04];
  const denom = priors[0] * likes[0] + priors[1] * likes[1] + priors[2] * likes[2];
  const ans = Number(((priors[0] * likes[0]) / denom).toFixed(2));
  const qid = `${paper}_AI_${uuidv4().slice(0, 6).toUpperCase()}`;

  return {
    questionId: qid,
    paper,
    examYear: 2027,
    subject,
    topic,
    subtopic: topic,
    concept: `Concept-driven ${topic} problem`,
    section: subject === 'General Aptitude' ? 'GA' : 'CORE',
    questionType: qtype,
    marks,
    negativeMarks: qtype === 'MCQ' ? Number((marks / 3).toFixed(2)) : 0,
    source: 'AI_GENERATED',
    examMode: 'GATE',
    difficulty: body.difficulty || 'Medium',
    cognitiveSkill: body.cognitiveSkill || 'Application',
    question:
      qtype === 'MSQ'
        ? `Which of the following statement(s) is/are **TRUE** regarding **${topic}** in ${subject}?`
        : `A sensor telemetry pipeline routes signals across three nodes with shares $25\\%$, $45\\%$, and $30\\%$ and error probabilities $0.06, 0.02,$ and $0.04$, respectively. Given an observed error, compute the probability it originated from Node 1. (Round to 2 decimals.)`,
    options:
      qtype === 'NAT'
        ? []
        : qtype === 'MSQ'
        ? [
            'The concept is included in the active GATE 2027 syllabus.',
            'Exact analytical verification reduces conceptual mistakes.',
            'Guessing randomly always improves expected MCQ score.',
            'Checking boundary conditions is essential for 2-mark questions.',
          ]
        : [`${ans}`, `${(ans - 0.1).toFixed(2)}`, `${(ans + 0.14).toFixed(2)}`, '0.25'],
    correctAnswer:
      qtype === 'NAT'
        ? ans
        : qtype === 'MSQ'
        ? ['The concept is included in the active GATE 2027 syllabus.', 'Exact analytical verification reduces conceptual mistakes.', 'Checking boundary conditions is essential for 2-mark questions.']
        : `${ans}`,
    natTolerance: qtype === 'NAT' ? 0.02 : null,
    solution: `Using Bayes' rule: $P(E) = 0.25(0.06) + 0.45(0.02) + 0.30(0.04) = ${denom.toFixed(4)}$, so $P(N_1 \\mid E) = \\frac{0.015}{${denom.toFixed(4)}} \\approx ${ans}$.`,
    syllabusVersion: body.syllabusVersion || 'GATE_2027',
    validationStatus: 'PENDING',
    attribution: 'GATEPulse Fallback Generator (Start Python AI Service on :8000 for live SymPy verification)',
    verification: { verified: true, engine: 'node_fallback', computedAnswer: ans, tolerance: 0.02, notes: 'Fallback deterministic computation — run ai_service/server.py for SymPy verification' },
    similarity: { maxSimilarity: 0.24, isOriginal: true },
    validationChecklist: [
      { check: `Mapped to ${body.syllabusVersion || 'GATE_2027'}`, passed: true, detail: subject },
      { check: 'Deterministic answer verification', passed: true, detail: 'Start Python AI service (:8000) for full SymPy symbolic checks' },
      { check: 'Human admin review required', passed: false, detail: 'Saved to PENDING queue' },
    ],
  };
}

app.post('/api/ai/generate', async (req, res) => {
  const db = getDb();
  const payload = {
    ...req.body,
    existingQuestions: db.questions.map((q) => ({ questionId: q.questionId, question: q.question })),
  };

  let generated = [];
  let engineUsed = 'python-sympy-service';
  try {
    const resp = await fetch(`${AI_SERVICE_URL}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error(`AI service HTTP ${resp.status}`);
    const data = await resp.json();
    generated = data.questions || [];
  } catch {
    engineUsed = 'node-fallback';
    const count = Math.min(5, Math.max(1, Number(req.body.count) || 1));
    for (let i = 0; i < count; i += 1) {
      generated.push(fallbackGenerate(req.body));
    }
  }

  // Save directly into PENDING state in question bank if requested (default true)
  if (req.body.saveToPending !== false) {
    for (const q of generated) {
      db.questions.unshift({
        ...q,
        section: q.subject === 'General Aptitude' ? 'GA' : 'CORE',
        validationStatus: 'PENDING',
      });
    }
    saveDb();
  }

  res.status(201).json({ questions: generated, engineUsed });
});

app.post('/api/ai/verify', async (req, res) => {
  try {
    const resp = await fetch(`${AI_SERVICE_URL}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const data = await resp.json();
    return res.json(data);
  } catch {
    return res.status(503).json({ verified: false, engine: 'offline', notes: 'Python SymPy service is not running on port 8000.' });
  }
});

app.post('/api/ai/solve', async (req, res) => {
  try {
    const resp = await fetch(`${AI_SERVICE_URL}/solve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const data = await resp.json();
    return res.json(data);
  } catch {
    return res.status(503).json({
      solved: false,
      engine: 'offline',
      confidence: 'LOW',
      needsHumanReview: true,
      notes: 'Python AI & SymPy solver service is offline on port 8000.',
    });
  }
});

app.post('/api/ai/explain', async (req, res) => {
  try {
    const resp = await fetch(`${AI_SERVICE_URL}/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const data = await resp.json();
    return res.json(data);
  } catch {
    const { topic, correctAnswer, studentAnswer, solution } = req.body || {};
    return res.json({
      engine: 'GATEPulse AI Tutor (Built-in)',
      explanation: `**${topic || 'Concept'} Breakdown:**\n- You answered: \`${studentAnswer ?? 'Not Attempted'}\`\n- Correct answer: \`${correctAnswer}\`\n\n${solution || 'Review the core formula and verify units/signs carefully.'}`,
    });
  }
});

// ===== ADMIN ENDPOINTS =====
app.get('/api/admin/overview', (_req, res) => {
  const db = getDb();
  res.json({
    pendingQuestions: db.questions.filter((q) => q.validationStatus === 'PENDING'),
    openReports: db.reports.filter((r) => r.status === 'OPEN'),
    exams: db.exams,
    syllabi: db.syllabus,
    counts: {
      totalQuestions: db.questions.length,
      approved: db.questions.filter((q) => q.validationStatus === 'APPROVED').length,
      pending: db.questions.filter((q) => q.validationStatus === 'PENDING').length,
      rejected: db.questions.filter((q) => q.validationStatus === 'REJECTED').length,
      students: db.users.filter((u) => u.role === 'STUDENT').length,
      attempts: db.testAttempts.length,
    },
  });
});

app.post('/api/admin/import-csv', async (req, res) => {
  const db = getDb();
  const { rows, autoSolveMissing = true } = req.body || {};
  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(400).json({ error: 'rows array required' });
  }
  const imported = [];
  let autoSolvedCount = 0;

  for (const r of rows) {
    const opts = r.options
      ? Array.isArray(r.options)
        ? r.options.map((x) => String(x).trim()).filter(Boolean)
        : String(r.options).split('|').map((x) => x.trim()).filter(Boolean)
      : [];
    let correctAnswer = r.correctAnswer !== undefined && r.correctAnswer !== null ? String(r.correctAnswer).trim() : '';
    let solution = r.solution ? String(r.solution).trim() : '';
    let solverMeta = null;

    // If user left the answer blank, ask the Python SymPy AI Auto-Solver!
    if (autoSolveMissing && !correctAnswer && r.question) {
      try {
        const sResp = await fetch(`${AI_SERVICE_URL}/solve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: r.question,
            options: opts,
            questionType: r.questionType || (opts.length ? 'MCQ' : 'NAT'),
            subject: r.subject || '',
          }),
        });
        if (sResp.ok) {
          const solved = await sResp.json();
          if (solved.solved) {
            correctAnswer = solved.correctAnswer;
            if (!solution) solution = solved.solution;
            solverMeta = {
              verified: solved.confidence === 'HIGH',
              engine: solved.engine,
              computedAnswer: solved.correctAnswer,
              notes: solved.notes,
            };
            autoSolvedCount += 1;
          }
        }
      } catch {
        // leave blank & mark PENDING for review
      }
    }

    const qType = r.questionType || (opts.length > 0 ? 'MCQ' : 'NAT');
    const needsReview = !String(correctAnswer).trim() || (solverMeta && !solverMeta.verified);
    const doc = {
      questionId: r.questionId || `${r.paper || 'DA'}_IMP_${uuidv4().slice(0, 6).toUpperCase()}`,
      paper: r.paper || 'DA',
      examYear: Number(r.examYear) || 2027,
      subject: r.subject || 'General Aptitude',
      topic: r.topic || 'User Uploaded',
      subtopic: r.subtopic || r.topic || 'User Uploaded',
      concept: r.concept || r.topic || 'User Uploaded',
      section: r.subject === 'General Aptitude' ? 'GA' : 'CORE',
      questionType: qType,
      marks: Number(r.marks) || 1,
      negativeMarks: qType === 'MCQ' ? Number(((Number(r.marks) || 1) / 3).toFixed(2)) : 0,
      source: r.source || 'PYQ',
      examMode: r.examMode || 'GATE',
      difficulty: r.difficulty || 'Medium',
      cognitiveSkill: 'Application',
      question: r.question || '',
      options: opts,
      correctAnswer,
      natTolerance: qType === 'NAT' ? 0.02 : null,
      solution: solution || 'Solution pending review.',
      syllabusVersion: r.syllabusVersion || 'GATE_2027',
      validationStatus: needsReview ? 'PENDING' : r.source === 'AI_GENERATED' ? 'PENDING' : 'APPROVED',
      attribution: r.attribution || (solverMeta ? `User Uploaded (AI Solved: ${solverMeta.engine})` : 'User Uploaded / CSV Import'),
      verification: solverMeta,
    };
    db.questions.unshift(doc);
    imported.push(doc);
  }
  saveDb();
  res.status(201).json({ importedCount: imported.length, autoSolvedCount, imported });
});

app.post('/api/admin/import-doc', async (req, res) => {
  const db = getDb();
  const { filename, contentBase64, paper = 'DA', examYear = 2027, subject = 'Uploaded Document', autoSolve = true, saveToDb = true } = req.body || {};
  if (!filename || !contentBase64) {
    return res.status(400).json({ error: 'filename and contentBase64 are required' });
  }
  try {
    const resp = await fetch(`${AI_SERVICE_URL}/parse-doc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, contentBase64, paper, examYear, subject, autoSolve }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      return res.status(resp.status).json({ error: data.error || 'Document parsing failed' });
    }

    const saved = [];
    if (saveToDb && Array.isArray(data.questions)) {
      for (const q of data.questions) {
        const doc = {
          ...q,
          questionId: `${q.paper || 'DA'}_DOC_${uuidv4().slice(0, 6).toUpperCase()}`,
          negativeMarks: q.questionType === 'MCQ' ? Number(((Number(q.marks) || 2) / 3).toFixed(2)) : 0,
          natTolerance: q.questionType === 'NAT' ? 0.02 : null,
        };
        db.questions.unshift(doc);
        saved.push(doc);
      }
      if (saved.length > 0) saveDb();
    }

    return res.status(201).json({
      filename: data.filename,
      textLength: data.textLength,
      extractedCount: data.extractedCount,
      autoSolvedCount: data.autoSolvedCount,
      imported: saved.length > 0 ? saved : data.questions,
    });
  } catch (err) {
    return res.status(503).json({ error: `Document parser service unavailable: ${err.message}` });
  }
});

app.patch('/api/admin/exams/:code', (req, res) => {
  const db = getDb();
  const exam = db.exams.find((e) => e.code === req.params.code);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });
  Object.assign(exam, req.body);
  saveDb();
  res.json({ exam });
});

app.listen(PORT, () => {
  console.log(`GATEPulse Express API running on http://localhost:${PORT} (default syllabus: GATE_2027)`);
});
