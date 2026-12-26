import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { EXAMS, SYLLABI } from './seedSyllabi.js';
import { QUESTIONS_DA } from './seedQuestionsDA.js';
import { QUESTIONS_CS } from './seedQuestionsCS.js';
import { resetDb } from './store.js';
import { evaluateAttempt } from '../services/evaluator.js';
import { generateAiPerformanceReport } from '../services/aiAnalyst.js';

export function buildSeedData() {
  const allQuestions = [...QUESTIONS_DA, ...QUESTIONS_CS];
  const qById = new Map(allQuestions.map((q) => [q.questionId, q]));

  const passwordHash = bcrypt.hashSync('gate2027', 8);

  const users = [
    {
      userId: 'USR_STUDENT_01',
      name: 'Aditi Sharma',
      email: 'aditi@gatepulse.in',
      passwordHash,
      role: 'STUDENT',
      targetPaper: 'DA',
      syllabusVersion: 'GATE_2027',
      dailyGoal: 15,
      weeklyGoal: 80,
      streakDays: 6,
      longestStreak: 14,
      avatarInitials: 'AS',
      city: 'Bengaluru',
      createdAt: '2026-10-12T08:00:00.000Z',
    },
    {
      userId: 'USR_ADMIN_01',
      name: 'Dr. Vikram Rao',
      email: 'admin@gatepulse.in',
      passwordHash,
      role: 'ADMIN',
      targetPaper: 'CS',
      syllabusVersion: 'GATE_2027',
      dailyGoal: 10,
      weeklyGoal: 50,
      streakDays: 12,
      longestStreak: 22,
      avatarInitials: 'VR',
      city: 'Chennai',
      createdAt: '2026-09-01T08:00:00.000Z',
    },
    // Synthetic peers for realistic All India Leaderboard
    { userId: 'USR_PEER_01', name: 'Rohan Deshmukh', email: 'rohan@demo.in', passwordHash, role: 'STUDENT', targetPaper: 'DA', syllabusVersion: 'GATE_2027', city: 'Pune', streakDays: 19, avgScore: 86.4, testsCompleted: 14 },
    { userId: 'USR_PEER_02', name: 'Priya Nair', email: 'priya@demo.in', passwordHash, role: 'STUDENT', targetPaper: 'DA', syllabusVersion: 'GATE_2027', city: 'Kochi', streakDays: 15, avgScore: 82.1, testsCompleted: 12 },
    { userId: 'USR_PEER_03', name: 'Arjun Kulkarni', email: 'arjun@demo.in', passwordHash, role: 'STUDENT', targetPaper: 'CS', syllabusVersion: 'GATE_2027', city: 'Hyderabad', streakDays: 11, avgScore: 79.5, testsCompleted: 11 },
    { userId: 'USR_PEER_04', name: 'Sneha Verma', email: 'sneha@demo.in', passwordHash, role: 'STUDENT', targetPaper: 'DA', syllabusVersion: 'GATE_2027', city: 'New Delhi', streakDays: 9, avgScore: 74.8, testsCompleted: 9 },
    { userId: 'USR_PEER_05', name: 'Karthik Iyer', email: 'karthik@demo.in', passwordHash, role: 'STUDENT', targetPaper: 'CS', syllabusVersion: 'GATE_2027', city: 'Chennai', streakDays: 8, avgScore: 71.2, testsCompleted: 10 },
    { userId: 'USR_PEER_06', name: 'Meera Banerjee', email: 'meera@demo.in', passwordHash, role: 'STUDENT', targetPaper: 'DA', syllabusVersion: 'GATE_2027', city: 'Kolkata', streakDays: 7, avgScore: 68.9, testsCompleted: 8 },
  ];

  // Build subjects & topics collections from SYLLABI (GATE_2027 primary)
  const subjects = [];
  const topics = [];
  for (const syl of SYLLABI.filter((s) => s.syllabusVersion === 'GATE_2027')) {
    for (const sec of syl.sections) {
      subjects.push({
        subjectId: `${syl.paper}_${sec.code}`,
        paper: syl.paper,
        syllabusVersion: syl.syllabusVersion,
        code: sec.code,
        name: sec.subject,
        weightageMarks: sec.weightageMarks,
        pyqTarget: sec.pyqTarget,
        aiTarget: sec.aiTarget,
      });
      sec.topics.forEach((t, idx) => {
        topics.push({
          topicId: `${syl.paper}_${sec.code}_T${idx + 1}`,
          paper: syl.paper,
          subject: sec.subject,
          name: t,
          syllabusVersion: syl.syllabusVersion,
        });
      });
    }
  }

  const solutions = allQuestions.map((q) => ({
    solutionId: `SOL_${q.questionId}`,
    questionId: q.questionId,
    correctAnswer: q.correctAnswer,
    solution: q.solution,
    attribution: q.attribution,
    verifiedBy: q.source === 'AI_GENERATED' ? 'SymPy + SME Review' : 'Official Key Archive',
  }));

  const daApproved = QUESTIONS_DA.filter((q) => q.validationStatus === 'APPROVED');
  const csApproved = QUESTIONS_CS.filter((q) => q.validationStatus === 'APPROVED' && !['ISRO', 'PSU', 'RAILWAY'].includes(q.source));

  const mockTests = [
    {
      testId: 'MOCK_DA_2027_FULL_01',
      title: 'GATE 2027 DA — 70:30 Full Mock Test #1',
      paper: 'DA',
      syllabusVersion: 'GATE_2027',
      mode: 'GATE',
      blueprintType: 'FULL_70_30',
      durationMinutes: 180,
      totalQuestions: daApproved.length,
      totalMarks: daApproved.reduce((s, q) => s + q.marks, 0),
      pyqRatio: Number((daApproved.filter((q) => q.source === 'PYQ').length / daApproved.length).toFixed(2)),
      aiRatio: Number((daApproved.filter((q) => q.source === 'AI_GENERATED').length / daApproved.length).toFixed(2)),
      composition: {
        pyqCount: daApproved.filter((q) => q.source === 'PYQ').length,
        aiCount: daApproved.filter((q) => q.source === 'AI_GENERATED').length,
        externalCount: 0,
      },
      questionIds: daApproved.map((q) => q.questionId),
      createdAt: '2026-12-10T09:00:00.000Z',
    },
    {
      testId: 'MOCK_CS_2027_FULL_01',
      title: 'GATE 2027 CS — 70:30 Full Mock Test #1',
      paper: 'CS',
      syllabusVersion: 'GATE_2027',
      mode: 'GATE',
      blueprintType: 'FULL_70_30',
      durationMinutes: 180,
      totalQuestions: csApproved.length,
      totalMarks: csApproved.reduce((s, q) => s + q.marks, 0),
      pyqRatio: Number((csApproved.filter((q) => q.source === 'PYQ').length / csApproved.length).toFixed(2)),
      aiRatio: Number((csApproved.filter((q) => q.source === 'AI_GENERATED').length / csApproved.length).toFixed(2)),
      composition: {
        pyqCount: csApproved.filter((q) => q.source === 'PYQ').length,
        aiCount: csApproved.filter((q) => q.source === 'AI_GENERATED').length,
        externalCount: 0,
      },
      questionIds: csApproved.map((q) => q.questionId),
      createdAt: '2026-12-12T09:00:00.000Z',
    },
    {
      testId: 'MOCK_DA_ML_PROB_01',
      title: 'DA Topic Drill — Probability, Linear Algebra & ML',
      paper: 'DA',
      syllabusVersion: 'GATE_2027',
      mode: 'GATE',
      blueprintType: 'SUBJECT',
      durationMinutes: 45,
      totalQuestions: 10,
      totalMarks: 18,
      pyqRatio: 0.7,
      aiRatio: 0.3,
      composition: { pyqCount: 7, aiCount: 3, externalCount: 0 },
      questionIds: [
        'DA_PS_PYQ_01', 'DA_PS_PYQ_02', 'DA_PS_AI_01',
        'DA_LA_PYQ_01', 'DA_LA_PYQ_02', 'DA_LA_AI_01',
        'DA_ML_PYQ_01', 'DA_ML_PYQ_02', 'DA_ML_PYQ_03', 'DA_ML_AI_01',
      ],
      createdAt: '2026-12-15T10:30:00.000Z',
    },
    {
      testId: 'MOCK_ISRO_DRILL_01',
      title: 'ISRO Scientist/Engineer Technical Practice',
      paper: 'CS',
      syllabusVersion: 'GATE_2027',
      mode: 'ISRO',
      blueprintType: 'RECRUITMENT',
      durationMinutes: 30,
      totalQuestions: 3,
      totalMarks: 4,
      pyqRatio: 0,
      aiRatio: 0,
      composition: { pyqCount: 0, aiCount: 0, externalCount: 3 },
      questionIds: ['ISRO_CS_01', 'ISRO_CS_02', 'ISRO_DA_03'],
      createdAt: '2026-12-18T11:00:00.000Z',
    },
    {
      testId: 'MOCK_PSU_DRILL_01',
      title: 'PSU Technical & Math Speed Drill',
      paper: 'CS',
      syllabusVersion: 'GATE_2027',
      mode: 'PSU',
      blueprintType: 'RECRUITMENT',
      durationMinutes: 30,
      totalQuestions: 2,
      totalMarks: 3,
      pyqRatio: 0,
      aiRatio: 0,
      composition: { pyqCount: 0, aiCount: 0, externalCount: 2 },
      questionIds: ['PSU_CS_01', 'PSU_DA_02'],
      createdAt: '2026-12-19T12:00:00.000Z',
    },
    {
      testId: 'MOCK_RAILWAY_DRILL_01',
      title: 'Railway JE / Technical Aptitude Practice',
      paper: 'CS',
      syllabusVersion: 'GATE_2027',
      mode: 'RAILWAY',
      blueprintType: 'RECRUITMENT',
      durationMinutes: 25,
      totalQuestions: 2,
      totalMarks: 2,
      pyqRatio: 0,
      aiRatio: 0,
      composition: { pyqCount: 0, aiCount: 0, externalCount: 2 },
      questionIds: ['RRB_TECH_01', 'RRB_TECH_02'],
      createdAt: '2026-12-20T14:00:00.000Z',
    },
  ];

  const testQuestions = [];
  for (const mt of mockTests) {
    mt.questionIds.forEach((qid, idx) => {
      testQuestions.push({
        testId: mt.testId,
        questionId: qid,
        order: idx + 1,
      });
    });
  }

  // Create 3 completed historical attempts for rich analytics charts on first load!
  const hist1Ids = ['DA_GA_PYQ_01', 'DA_PS_PYQ_01', 'DA_PS_PYQ_02', 'DA_LA_PYQ_01', 'DA_LA_PYQ_02', 'DA_CO_PYQ_01', 'DA_DSA_PYQ_01', 'DA_ML_PYQ_01', 'DA_ML_PYQ_03', 'DA_AI_PYQ_02'];
  const hist1Resp = {
    DA_GA_PYQ_01: { answer: 'We do not know of any species other than humans that possesses the ability to construct mental worlds.', status: 'ANSWERED', timeSpentSec: 65 },
    DA_PS_PYQ_01: { answer: '0.45', status: 'ANSWERED', timeSpentSec: 185 }, // wrong NAT (prob weakness)
    DA_PS_PYQ_02: { answer: '54', status: 'ANSWERED', timeSpentSec: 95 }, // wrong NAT
    DA_LA_PYQ_01: { answer: '170', status: 'ANSWERED', timeSpentSec: 140 }, // correct
    DA_LA_PYQ_02: { answer: '$4$', status: 'ANSWERED', timeSpentSec: 50 }, // correct
    DA_CO_PYQ_01: { answer: '-5', status: 'ANSWERED', timeSpentSec: 110 }, // correct
    DA_DSA_PYQ_01: { answer: '$\\Theta(n \\log n)$', status: 'ANSWERED', timeSpentSec: 80 }, // wrong MCQ (-0.33)
    DA_ML_PYQ_01: { answer: '0.5', status: 'ANSWERED', timeSpentSec: 70 }, // correct
    DA_ML_PYQ_03: { answer: '80', status: 'ANSWERED', timeSpentSec: 55 }, // correct
    DA_AI_PYQ_02: { answer: '3', status: 'ANSWERED', timeSpentSec: 60 }, // correct
  };

  const hist2Ids = ['DA_PS_PYQ_03', 'DA_PS_AI_01', 'DA_LA_AI_01', 'DA_CO_AI_01', 'DA_DSA_PYQ_02', 'DA_DB_PYQ_01', 'DA_ML_PYQ_02', 'DA_AI_PYQ_01'];
  const hist2Resp = {
    DA_PS_PYQ_03: { answer: '$1 - e^{-2}$', status: 'ANSWERED', timeSpentSec: 70 },
    DA_PS_AI_01: { answer: '0.32', status: 'ANSWERED', timeSpentSec: 210 },
    DA_LA_AI_01: { answer: '10', status: 'ANSWERED', timeSpentSec: 90 },
    DA_CO_AI_01: { answer: '18', status: 'ANSWERED', timeSpentSec: 150 },
    DA_DSA_PYQ_02: { answer: ['Constructing a binary min-heap from an unsorted array takes $O(n)$ worst-case time.', 'Extracting the minimum element takes $O(\\log n)$ worst-case time.', 'The second smallest element is always a direct child of the root.'], status: 'ANSWERED', timeSpentSec: 130 },
    DA_DB_PYQ_01: { answer: '3NF', status: 'ANSWERED', timeSpentSec: 95 }, // wrong MCQ (-0.67)
    DA_ML_PYQ_02: { answer: '0.4', status: 'ANSWERED', timeSpentSec: 110 },
    DA_AI_PYQ_01: { answer: ['A consistent (monotonic) heuristic is always admissible (assuming $h(\\text{goal}) = 0$).', 'For A* graph search, consistency guarantees optimality when each node is expanded at most once.', 'Setting $h(n) = 0$ for all nodes reduces A* to Uniform Cost Search (UCS).'], status: 'ANSWERED', timeSpentSec: 145 },
  };

  const hist3Ids = ['CS_GA_PYQ_01', 'CS_EM_PYQ_01', 'CS_COA_PYQ_01', 'CS_PDS_PYQ_01', 'CS_ALG_PYQ_01', 'CS_OS_PYQ_01', 'CS_CN_PYQ_01'];
  const hist3Resp = {
    CS_GA_PYQ_01: { answer: '$16\\text{ s}$', status: 'ANSWERED', timeSpentSec: 60 },
    CS_EM_PYQ_01: { answer: '7', status: 'ANSWERED', timeSpentSec: 55 },
    CS_COA_PYQ_01: { answer: '5', status: 'ANSWERED', timeSpentSec: 115 },
    CS_PDS_PYQ_01: { answer: '15', status: 'ANSWERED', timeSpentSec: 45 },
    CS_ALG_PYQ_01: { answer: '$\\Theta(n^2 \\log n)$', status: 'ANSWERED', timeSpentSec: 90 },
    CS_OS_PYQ_01: { answer: '110', status: 'ANSWERED', timeSpentSec: 130 }, // wrong NAT
    CS_CN_PYQ_01: { answer: '62', status: 'ANSWERED', timeSpentSec: 40 },
  };

  const attemptDefinitions = [
    {
      attemptId: 'ATT_HIST_01',
      testId: 'MOCK_DA_ML_PROB_01',
      title: 'DA Topic Drill — Probability, Linear Algebra & ML',
      paper: 'DA',
      mode: 'GATE',
      syllabusVersion: 'GATE_2027',
      userId: 'USR_STUDENT_01',
      status: 'SUBMITTED',
      startedAt: '2026-12-16T10:00:00.000Z',
      submittedAt: '2026-12-16T10:16:00.000Z',
      remainingSeconds: 1740,
      durationMinutes: 45,
      questionIds: hist1Ids,
      responses: hist1Resp,
    },
    {
      attemptId: 'ATT_HIST_02',
      testId: 'MOCK_CS_2027_FULL_01',
      title: 'GATE 2027 CS — Mini Mock #1',
      paper: 'CS',
      mode: 'GATE',
      syllabusVersion: 'GATE_2027',
      userId: 'USR_STUDENT_01',
      status: 'SUBMITTED',
      startedAt: '2026-12-20T15:00:00.000Z',
      submittedAt: '2026-12-20T15:09:00.000Z',
      remainingSeconds: 9800,
      durationMinutes: 180,
      questionIds: hist3Ids,
      responses: hist3Resp,
    },
    {
      attemptId: 'ATT_HIST_03',
      testId: 'MOCK_DA_2027_FULL_01',
      title: 'GATE 2027 DA — 70:30 Practice Checkpoint #2',
      paper: 'DA',
      mode: 'GATE',
      syllabusVersion: 'GATE_2027',
      userId: 'USR_STUDENT_01',
      status: 'SUBMITTED',
      startedAt: '2026-12-24T11:00:00.000Z',
      submittedAt: '2026-12-24T11:18:00.000Z',
      remainingSeconds: 9720,
      durationMinutes: 180,
      questionIds: hist2Ids,
      responses: hist2Resp,
    },
  ];

  const results = [];
  const responses = [];
  for (const att of attemptDefinitions) {
    const evalRes = evaluateAttempt(att, qById);
    const aiReport = generateAiPerformanceReport(evalRes);
    results.push({
      resultId: `RES_${att.attemptId}`,
      attemptId: att.attemptId,
      testId: att.testId,
      title: att.title,
      paper: att.paper,
      mode: att.mode,
      syllabusVersion: att.syllabusVersion,
      userId: att.userId,
      submittedAt: att.submittedAt,
      ...evalRes,
      aiReport,
    });
    for (const [qid, r] of Object.entries(att.responses)) {
      responses.push({
        attemptId: att.attemptId,
        userId: att.userId,
        questionId: qid,
        ...r,
      });
    }
  }

  const bookmarks = [
    {
      bookmarkId: 'BM_01',
      userId: 'USR_STUDENT_01',
      questionId: 'DA_PS_PYQ_01',
      note: 'Review Bayes denominator formulation & round to 3 decimal places.',
      createdAt: '2026-12-17T08:30:00.000Z',
    },
    {
      bookmarkId: 'BM_02',
      userId: 'USR_STUDENT_01',
      questionId: 'DA_LA_AI_01',
      note: 'Great SVD Frobenius norm identity: sqrt(sum sigma_i^2).',
      createdAt: '2026-12-24T12:15:00.000Z',
    },
    {
      bookmarkId: 'BM_03',
      userId: 'USR_STUDENT_01',
      questionId: 'CS_OS_PYQ_01',
      note: 'EMAT trap: TLB lookup is added on BOTH hit and miss.',
      createdAt: '2026-12-21T09:00:00.000Z',
    },
  ];

  const reports = [
    {
      reportId: 'REP_01',
      questionId: 'CS_COA_AI_01',
      userId: 'USR_STUDENT_01',
      reason: 'Verify if question explicitly states zero stall cycles (it does, confirm wording).',
      status: 'OPEN',
      createdAt: '2026-12-22T14:20:00.000Z',
    },
  ];

  return {
    _meta: {
      version: '2.0',
      defaultSyllabusVersion: 'GATE_2027',
      updatedAt: new Date().toISOString(),
    },
    users,
    exams: EXAMS,
    syllabus: SYLLABI,
    subjects,
    topics,
    questions: allQuestions,
    solutions,
    mockTests,
    testQuestions,
    testAttempts: attemptDefinitions,
    responses,
    results,
    bookmarks,
    reports,
  };
}

export function runSeed() {
  const data = buildSeedData();
  resetDb(data);
  console.log(
    `Seeded GATEPulse DB: ${data.syllabus.length} syllabi (GATE 2027 default), ${data.questions.length} questions, ${data.mockTests.length} mock tests, ${data.results.length} sample results.`
  );
  return data;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runSeed();
}
