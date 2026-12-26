/**
 * 70% PYQ + 30% AI-Generated Mock Test Composition Engine.
 * Strictly honors selected syllabusVersion (default GATE_2027), mode separation
 * (GATE / PSU / ISRO / RAILWAY / COMBINED), and approval status (APPROVED only!).
 */
import { v4 as uuidv4 } from 'uuid';

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateMockTest(db, config) {
  const {
    title,
    paper = 'DA',
    syllabusVersion = 'GATE_2027',
    mode = 'GATE',
    totalQuestions = 15,
    pyqRatio = 0.7,
    subjects = [],
    difficulty = 'ALL',
    durationMinutes = 180,
    blueprintType = 'FULL_70_30',
    weakTopics = [],
  } = config;

  // CRITICAL: Only APPROVED questions ever enter official mock pools!
  let pool = db.questions.filter((q) => q.validationStatus === 'APPROVED');

  if (mode === 'GATE') {
    pool = pool.filter(
      (q) =>
        q.paper === paper &&
        (q.source === 'PYQ' || q.source === 'AI_GENERATED') &&
        (q.syllabusVersion === syllabusVersion || q.source === 'PYQ')
    );
  } else if (mode === 'ISRO') {
    pool = pool.filter((q) => q.source === 'ISRO' || q.examMode === 'ISRO');
  } else if (mode === 'PSU') {
    pool = pool.filter((q) => q.source === 'PSU' || q.examMode === 'PSU');
  } else if (mode === 'RAILWAY') {
    pool = pool.filter((q) => q.source === 'RAILWAY' || q.examMode === 'RAILWAY');
  } else if (mode === 'COMBINED') {
    pool = pool.filter((q) => q.paper === paper || ['ISRO', 'PSU', 'RAILWAY'].includes(q.source));
  }

  if (Array.isArray(subjects) && subjects.length > 0) {
    pool = pool.filter((q) => subjects.includes(q.subject));
  }

  if (difficulty && difficulty !== 'ALL') {
    const filtered = pool.filter((q) => q.difficulty === difficulty);
    if (filtered.length >= 3) pool = filtered;
  }

  // Adaptive prioritization for weak topics
  if (blueprintType === 'ADAPTIVE' && weakTopics.length > 0) {
    const weakSet = new Set(weakTopics);
    const prioritized = pool.filter((q) => weakSet.has(q.subject) || weakSet.has(q.topic));
    const rest = pool.filter((q) => !weakSet.has(q.subject) && !weakSet.has(q.topic));
    pool = [...shuffle(prioritized), ...shuffle(rest)];
  }

  const targetCount = Math.min(Number(totalQuestions) || 15, pool.length || 1);
  let selected = [];

  if (mode === 'GATE') {
    const pyqPool = shuffle(pool.filter((q) => q.source === 'PYQ'));
    const aiPool = shuffle(pool.filter((q) => q.source === 'AI_GENERATED'));

    // Exact official 65-question / 100-mark structure when requesting a full-length mock!
    if (targetCount === 65 && (!subjects || subjects.length === 0)) {
      const pickWithRatio = (list, count) => {
        const pList = shuffle(list.filter((q) => q.source === 'PYQ'));
        const aList = shuffle(list.filter((q) => q.source === 'AI_GENERATED'));
        const wantPyq = Math.round(count * Number(pyqRatio));
        const wantAi = count - wantPyq;
        let out = [...pList.slice(0, wantPyq), ...aList.slice(0, wantAi)];
        const used = new Set(out.map((q) => q.questionId));
        if (out.length < count) {
          out = [...out, ...shuffle(list.filter((q) => !used.has(q.questionId))).slice(0, count - out.length)];
        }
        return out;
      };
      const ga1 = pickWithRatio(pool.filter((q) => q.section === 'GA' && q.marks === 1), 5);
      const ga2 = pickWithRatio(pool.filter((q) => q.section === 'GA' && q.marks === 2), 5);
      const c1 = pickWithRatio(pool.filter((q) => q.section !== 'GA' && q.marks === 1), 25);
      const c2 = pickWithRatio(pool.filter((q) => q.section !== 'GA' && q.marks === 2), 30);
      selected = [...ga1, ...ga2, ...c1, ...c2];
    } else {
      const desiredPyq = Math.round(targetCount * Number(pyqRatio));
      const desiredAi = Math.max(0, targetCount - desiredPyq);

      selected = [
        ...pyqPool.slice(0, desiredPyq),
        ...aiPool.slice(0, desiredAi),
      ];
    }

    // Fill shortfall if one bucket ran low while keeping exact pool purity (still GATE paper only!)
    const usedIds = new Set(selected.map((q) => q.questionId));
    if (selected.length < targetCount) {
      const remaining = shuffle(pool.filter((q) => !usedIds.has(q.questionId)));
      selected = [...selected, ...remaining.slice(0, targetCount - selected.length)];
    }
  } else {
    selected = shuffle(pool).slice(0, targetCount);
  }

  // Order with General Aptitude first (matching official GATE DigiALM layout!)
  const gaQuestions = selected.filter((q) => q.section === 'GA' || q.subject === 'General Aptitude');
  const coreQuestions = selected.filter((q) => q.section !== 'GA' && q.subject !== 'General Aptitude');
  const ordered = [...gaQuestions, ...coreQuestions];

  const pyqCount = ordered.filter((q) => q.source === 'PYQ').length;
  const aiCount = ordered.filter((q) => q.source === 'AI_GENERATED').length;
  const externalCount = ordered.length - pyqCount - aiCount;
  const totalMarks = ordered.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);

  const testId = `MOCK_${paper}_${mode}_${uuidv4().slice(0, 6).toUpperCase()}`;
  const testDoc = {
    testId,
    title:
      title ||
      (mode === 'GATE'
        ? `GATE ${syllabusVersion.replace('GATE_', '')} ${paper} — 70:30 Custom Mock (${ordered.length} Qs)`
        : `${mode} Practice Test (${ordered.length} Qs)`),
    paper,
    syllabusVersion,
    mode,
    blueprintType,
    durationMinutes: Number(durationMinutes) || 180,
    totalQuestions: ordered.length,
    totalMarks,
    pyqRatio: ordered.length > 0 ? Number((pyqCount / ordered.length).toFixed(2)) : 0,
    aiRatio: ordered.length > 0 ? Number((aiCount / ordered.length).toFixed(2)) : 0,
    composition: { pyqCount, aiCount, externalCount },
    questionIds: ordered.map((q) => q.questionId),
    createdAt: new Date().toISOString(),
  };

  db.mockTests.unshift(testDoc);
  return testDoc;
}
