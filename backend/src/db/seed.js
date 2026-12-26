import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import { EXAMS, SYLLABI } from './seedSyllabi.js';
import { QUESTIONS_DA } from './seedQuestionsDA.js';
import { QUESTIONS_CS } from './seedQuestionsCS.js';
import { buildExact65QuestionPool } from './seedFullBank.js';
import { buildOfficialPyqMockTests } from './seedPyqPapers.js';
import { buildChapterTests } from './seedChapterTests.js';
import { buildSectionalTests } from './seedSectionalTests.js';
import { resetDb } from './store.js';
import { evaluateAttempt } from '../services/evaluator.js';
import { generateAiPerformanceReport } from '../services/aiAnalyst.js';

export function buildSeedData() {
  const baseQuestions = [...QUESTIONS_DA, ...QUESTIONS_CS];
  const daFull = buildExact65QuestionPool('DA', QUESTIONS_DA);
  const csFull = buildExact65QuestionPool('CS', QUESTIONS_CS);
  const chapters = buildChapterTests();
  const sectionals = buildSectionalTests();
  const allQuestions = [...baseQuestions, ...daFull.addedQuestions, ...csFull.addedQuestions, ...chapters.chapterQuestions, ...sectionals.sectionalQuestions];
  const qById = new Map(allQuestions.map((q) => [q.questionId, q]));

  const passwordHash = bcrypt.hashSync('gate2027', 8);

  const users = [
    {
      userId: 'USR_STUDENT_01',
      loginId: 'GP-2027-0001',
      name: 'Aditi Sharma',
      email: 'aditi@gatepulse.in',
      passwordHash,
      role: 'STUDENT',
      targetPaper: 'DA',
      syllabusVersion: 'GATE_2027',
      dailyGoal: 15,
      weeklyGoal: 80,
      streakDays: 1,
      longestStreak: 1,
      avatarInitials: 'AS',
      city: 'Bengaluru',
      createdAt: '2026-10-12T08:00:00.000Z',
    },
    {
      userId: 'USR_ADMIN_01',
      loginId: 'GP-ADMIN-0001',
      name: 'Dr. Vikram Rao',
      email: 'admin@gatepulse.in',
      passwordHash,
      role: 'ADMIN',
      targetPaper: 'CS',
      syllabusVersion: 'GATE_2027',
      dailyGoal: 10,
      weeklyGoal: 50,
      streakDays: 1,
      longestStreak: 1,
      avatarInitials: 'VR',
      city: 'Chennai',
      createdAt: '2026-09-01T08:00:00.000Z',
    },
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

  const daFullQuestions = daFull.fullMock65Ids.map((id) => qById.get(id)).filter(Boolean);
  const csFullQuestions = csFull.fullMock65Ids.map((id) => qById.get(id)).filter(Boolean);

  const mockTests = [
    {
      testId: 'MOCK_DA_2027_FULL_01',
      title: 'GATE 2027 DA — Full Length Mock 1 (70:30)',
      paper: 'DA',
      syllabusVersion: 'GATE_2027',
      mode: 'GATE',
      blueprintType: 'FULL_70_30',
      difficulty: 'Intermediate',
      language: 'English',
      preparedBy: 'GATEPulse Academic Team & SymPy Engine',
      durationMinutes: 180,
      totalQuestions: daFullQuestions.length,
      totalMarks: daFullQuestions.reduce((s, q) => s + q.marks, 0),
      pyqRatio: Number((daFullQuestions.filter((q) => q.source === 'PYQ').length / daFullQuestions.length).toFixed(2)),
      aiRatio: Number((daFullQuestions.filter((q) => q.source === 'AI_GENERATED').length / daFullQuestions.length).toFixed(2)),
      composition: {
        pyqCount: daFullQuestions.filter((q) => q.source === 'PYQ').length,
        aiCount: daFullQuestions.filter((q) => q.source === 'AI_GENERATED').length,
        externalCount: 0,
      },
      questionIds: daFull.fullMock65Ids,
      createdAt: '2026-12-10T09:00:00.000Z',
    },
    {
      testId: 'MOCK_CS_2027_FULL_01',
      title: 'GATE 2027 CS — Full Length Mock 1 (70:30)',
      paper: 'CS',
      syllabusVersion: 'GATE_2027',
      mode: 'GATE',
      blueprintType: 'FULL_70_30',
      difficulty: 'Intermediate',
      language: 'English',
      preparedBy: 'GATEPulse Academic Team & SymPy Engine',
      durationMinutes: 180,
      totalQuestions: csFullQuestions.length,
      totalMarks: csFullQuestions.reduce((s, q) => s + q.marks, 0),
      pyqRatio: Number((csFullQuestions.filter((q) => q.source === 'PYQ').length / csFullQuestions.length).toFixed(2)),
      aiRatio: Number((csFullQuestions.filter((q) => q.source === 'AI_GENERATED').length / csFullQuestions.length).toFixed(2)),
      composition: {
        pyqCount: csFullQuestions.filter((q) => q.source === 'PYQ').length,
        aiCount: csFullQuestions.filter((q) => q.source === 'AI_GENERATED').length,
        externalCount: 0,
      },
      questionIds: csFull.fullMock65Ids,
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
    ...buildOfficialPyqMockTests(allQuestions),
    ...chapters.chapterTests,
    ...sectionals.sectionalTests,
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

  // Start with ZERO fake historical attempts — every attempt & score reflects real student tests!
  const attemptDefinitions = [];
  const results = [];
  const responses = [];
  void evaluateAttempt;
  void generateAiPerformanceReport;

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
