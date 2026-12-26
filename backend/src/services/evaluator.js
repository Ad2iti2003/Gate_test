/**
 * Strict official GATE Evaluation Engine.
 * - MCQ: +marks if exact match, -(marks/3) if wrong, 0 if unattempted.
 * - MSQ: +marks ONLY if exact set matches (no partial credit), 0 if wrong/unattempted.
 * - NAT: +marks if numeric answer within [correct - tol, correct + tol], 0 if wrong/unattempted.
 */

export function normalizeString(v) {
  return String(v ?? '').trim().toLowerCase();
}

export function isResponseAttempted(ans) {
  if (ans === null || ans === undefined) return false;
  if (Array.isArray(ans)) return ans.length > 0;
  return String(ans).trim() !== '';
}

export function gradeQuestion(question, studentAnswer) {
  if (!isResponseAttempted(studentAnswer)) {
    return { status: 'UNATTEMPTED', awarded: 0, isCorrect: false, negativeApplied: 0 };
  }

  const marks = Number(question.marks) || 1;
  const qtype = question.questionType;

  if (qtype === 'MCQ') {
    const correct = normalizeString(question.correctAnswer);
    const given = normalizeString(studentAnswer);
    if (given === correct) {
      return { status: 'CORRECT', awarded: marks, isCorrect: true, negativeApplied: 0 };
    }
    const neg = marks === 2 ? 2 / 3 : 1 / 3;
    return {
      status: 'INCORRECT',
      awarded: -Number(neg.toFixed(4)),
      isCorrect: false,
      negativeApplied: Number(neg.toFixed(4)),
    };
  }

  if (qtype === 'MSQ') {
    const expectedArr = Array.isArray(question.correctAnswer)
      ? question.correctAnswer.map(normalizeString).sort()
      : [normalizeString(question.correctAnswer)];
    const givenArr = Array.isArray(studentAnswer)
      ? [...new Set(studentAnswer.map(normalizeString))].sort()
      : [normalizeString(studentAnswer)];
    const match =
      expectedArr.length === givenArr.length &&
      expectedArr.every((val, idx) => val === givenArr[idx]);
    return {
      status: match ? 'CORRECT' : 'INCORRECT',
      awarded: match ? marks : 0, // NO negative marking for MSQ!
      isCorrect: match,
      negativeApplied: 0,
    };
  }

  // NAT
  const expectedNum = Number(question.correctAnswer);
  const givenNum = Number(String(studentAnswer).trim());
  const tol = question.natTolerance !== null && question.natTolerance !== undefined
    ? Number(question.natTolerance)
    : 0.05;
  if (!Number.isFinite(givenNum) || !Number.isFinite(expectedNum)) {
    return { status: 'INCORRECT', awarded: 0, isCorrect: false, negativeApplied: 0 };
  }
  const ok = Math.abs(givenNum - expectedNum) <= tol + 1e-9;
  return {
    status: ok ? 'CORRECT' : 'INCORRECT',
    awarded: ok ? marks : 0, // NO negative marking for NAT!
    isCorrect: ok,
    negativeApplied: 0,
  };
}

export function evaluateAttempt(attempt, questionsById) {
  let score = 0;
  let maxScore = 0;
  let positiveMarks = 0;
  let negativeMarksDeducted = 0;
  let correct = 0;
  let incorrect = 0;
  let unattempted = 0;
  let totalTimeSpentSec = 0;

  const byType = {
    MCQ: { total: 0, attempted: 0, correct: 0, incorrect: 0, marks: 0 },
    MSQ: { total: 0, attempted: 0, correct: 0, incorrect: 0, marks: 0 },
    NAT: { total: 0, attempted: 0, correct: 0, incorrect: 0, marks: 0 },
  };
  const bySource = {
    PYQ: { total: 0, correct: 0, marks: 0 },
    AI_GENERATED: { total: 0, correct: 0, marks: 0 },
    ISRO: { total: 0, correct: 0, marks: 0 },
    PSU: { total: 0, correct: 0, marks: 0 },
    RAILWAY: { total: 0, correct: 0, marks: 0 },
  };
  const subjectMap = new Map();
  const topicMap = new Map();
  const questionResults = [];

  for (const qid of attempt.questionIds || []) {
    const q = questionsById.get(qid);
    if (!q) continue;
    const resp = (attempt.responses && attempt.responses[qid]) || {};
    const marks = Number(q.marks) || 1;
    maxScore += marks;
    totalTimeSpentSec += Number(resp.timeSpentSec || 0);

    // Note: In official GATE, ANSWERED and ANSWERED_MARKED are BOTH evaluated!
    const evalResp = resp.status === 'ANSWERED' || resp.status === 'ANSWERED_MARKED'
      ? resp.answer
      : resp.answer;
    const graded = gradeQuestion(q, evalResp);

    score += graded.awarded;
    if (graded.status === 'CORRECT') {
      correct += 1;
      positiveMarks += marks;
    } else if (graded.status === 'INCORRECT') {
      incorrect += 1;
      negativeMarksDeducted += graded.negativeApplied;
    } else {
      unattempted += 1;
    }

    const typeBucket = byType[q.questionType] || (byType[q.questionType] = { total: 0, attempted: 0, correct: 0, incorrect: 0, marks: 0 });
    typeBucket.total += 1;
    if (graded.status !== 'UNATTEMPTED') typeBucket.attempted += 1;
    if (graded.status === 'CORRECT') typeBucket.correct += 1;
    if (graded.status === 'INCORRECT') typeBucket.incorrect += 1;
    typeBucket.marks = Number((typeBucket.marks + graded.awarded).toFixed(2));

    const srcBucket = bySource[q.source] || (bySource[q.source] = { total: 0, correct: 0, marks: 0 });
    srcBucket.total += 1;
    if (graded.status === 'CORRECT') srcBucket.correct += 1;
    srcBucket.marks = Number((srcBucket.marks + graded.awarded).toFixed(2));

    const subjEntry = subjectMap.get(q.subject) || { subject: q.subject, total: 0, correct: 0, incorrect: 0, unattempted: 0, score: 0, maxScore: 0 };
    subjEntry.total += 1;
    subjEntry.maxScore += marks;
    subjEntry.score += graded.awarded;
    if (graded.status === 'CORRECT') subjEntry.correct += 1;
    else if (graded.status === 'INCORRECT') subjEntry.incorrect += 1;
    else subjEntry.unattempted += 1;
    subjectMap.set(q.subject, subjEntry);

    const tKey = `${q.subject}::${q.topic}`;
    const tEntry = topicMap.get(tKey) || { subject: q.subject, topic: q.topic, total: 0, correct: 0, incorrect: 0, score: 0, maxScore: 0 };
    tEntry.total += 1;
    tEntry.maxScore += marks;
    tEntry.score += graded.awarded;
    if (graded.status === 'CORRECT') tEntry.correct += 1;
    if (graded.status === 'INCORRECT') tEntry.incorrect += 1;
    topicMap.set(tKey, tEntry);

    questionResults.push({
      questionId: q.questionId,
      subject: q.subject,
      topic: q.topic,
      section: q.section || 'CORE',
      questionType: q.questionType,
      source: q.source,
      marks,
      studentAnswer: evalResp ?? null,
      correctAnswer: q.correctAnswer,
      natTolerance: q.natTolerance ?? null,
      status: graded.status,
      awarded: Number(graded.awarded.toFixed(2)),
      negativeApplied: Number(graded.negativeApplied.toFixed(2)),
      timeSpentSec: Number(resp.timeSpentSec || 0),
    });
  }

  const attempted = correct + incorrect;
  const accuracy = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(1)) : 0;
  const clampedScore = Number(score.toFixed(2));
  const percentage = maxScore > 0 ? Number(((Math.max(0, clampedScore) / maxScore) * 100).toFixed(1)) : 0;

  const breakdownBySubject = [...subjectMap.values()].map((s) => ({
    ...s,
    score: Number(s.score.toFixed(2)),
    percentage: s.maxScore > 0 ? Number(((Math.max(0, s.score) / s.maxScore) * 100).toFixed(1)) : 0,
  }));

  const breakdownByTopic = [...topicMap.values()].map((t) => ({
    ...t,
    score: Number(t.score.toFixed(2)),
    percentage: t.maxScore > 0 ? Number(((Math.max(0, t.score) / t.maxScore) * 100).toFixed(1)) : 0,
  }));

  return {
    score: clampedScore,
    maxScore,
    percentage,
    accuracy,
    attempted,
    correct,
    incorrect,
    unattempted,
    positiveMarks: Number(positiveMarks.toFixed(2)),
    negativeMarksDeducted: Number(negativeMarksDeducted.toFixed(2)),
    totalTimeSpentSec,
    breakdownByType: byType,
    breakdownBySource: bySource,
    breakdownBySubject,
    breakdownByTopic,
    questionResults,
  };
}
