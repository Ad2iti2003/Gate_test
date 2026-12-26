/**
 * AI Performance Analyst: synthesizes actionable post-test diagnostics,
 * strongest/weakest topics, MCQ/MSQ/NAT error patterns, and recommended drills.
 */

export function generateAiPerformanceReport(evaluation) {
  const subjects = [...(evaluation.breakdownBySubject || [])].sort((a, b) => b.percentage - a.percentage);
  const topics = [...(evaluation.breakdownByTopic || [])].sort((a, b) => a.percentage - b.percentage);

  const strongest = subjects[0] || null;
  const weakest = subjects[subjects.length - 1] || null;

  const mcq = evaluation.breakdownByType?.MCQ || { attempted: 0, correct: 0, incorrect: 0 };
  const msq = evaluation.breakdownByType?.MSQ || { attempted: 0, correct: 0, incorrect: 0 };
  const nat = evaluation.breakdownByType?.NAT || { attempted: 0, correct: 0, incorrect: 0 };

  const mcqAcc = mcq.attempted > 0 ? Math.round((mcq.correct / mcq.attempted) * 100) : 0;
  const msqAcc = msq.attempted > 0 ? Math.round((msq.correct / msq.attempted) * 100) : 0;
  const natAcc = nat.attempted > 0 ? Math.round((nat.correct / nat.attempted) * 100) : 0;

  const insights = [];
  if (strongest) {
    insights.push(`Your strongest subject is **${strongest.subject}** (${strongest.percentage}% score).`);
  }
  if (weakest && weakest !== strongest) {
    insights.push(`Your weakest subject is **${weakest.subject}** (${weakest.percentage}% score) — prioritize targeted drills here.`);
  }
  insights.push(`Your MCQ accuracy is **${mcqAcc}%** (${mcq.correct}/${mcq.attempted}), MSQ accuracy is **${msqAcc}%**, and NAT accuracy is **${natAcc}%**.`);

  if (evaluation.negativeMarksDeducted > 0) {
    insights.push(`You lost **${evaluation.negativeMarksDeducted.toFixed(2)} marks** to MCQ negative marking — avoid guessing on uncertain 2-mark MCQs.`);
  }
  if (nat.incorrect > 0) {
    insights.push(`You missed **${nat.incorrect} NAT question(s)** — likely rounding or calculation errors since NAT carries zero penalty.`);
  }
  if (msq.incorrect > 0) {
    insights.push(`You missed **${msq.incorrect} MSQ question(s)** — remember MSQs have no partial credit; verify every single option independently.`);
  }

  const recommendedTopics = topics
    .filter((t) => t.percentage < 70)
    .slice(0, 6)
    .map((t) => `${t.topic} (${t.subject})`);

  if (recommendedTopics.length === 0 && topics.length > 0) {
    recommendedTopics.push(`Timed revision on ${topics[0].topic}`);
  }

  // Readiness index (0–100) blending score percentage, accuracy & attempt ratio
  const attemptRate = (evaluation.attempted / Math.max(1, evaluation.attempted + evaluation.unattempted)) * 100;
  const readinessScore = Math.round(
    Math.min(100, evaluation.percentage * 0.55 + evaluation.accuracy * 0.3 + attemptRate * 0.15)
  );

  return {
    summary: strongest && weakest
      ? `Strong performance in ${strongest.subject}; focus next on ${weakest.subject} and reducing MCQ negative marks.`
      : 'Keep practicing consistently across MCQ, MSQ, and NAT question types.',
    strongestSubject: strongest ? strongest.subject : 'N/A',
    weakestSubject: weakest ? weakest.subject : 'N/A',
    mcqAccuracy: mcqAcc,
    msqAccuracy: msqAcc,
    natAccuracy: natAcc,
    negativeLoss: evaluation.negativeMarksDeducted,
    readinessScore,
    insights,
    recommendedTopics,
  };
}
