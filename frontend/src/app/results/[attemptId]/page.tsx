'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import MathText from '@/components/MathText';
import { api, formatDuration } from '@/lib/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Sparkles, CheckCircle2, XCircle, MinusCircle, ArrowLeft, Bot } from 'lucide-react';

export default function ResultDetailPage() {
  const params = useParams();
  const attemptId = String(params.attemptId);
  const [data, setData] = useState<any>(null);
  const [tutorMap, setTutorMap] = useState<Record<string, string>>({});
  const [loadingTutor, setLoadingTutor] = useState<string | null>(null);

  useEffect(() => {
    api.getResultDetail(attemptId).then(setData);
  }, [attemptId]);

  const askAiTutor = async (item: any) => {
    const qid = item.questionId;
    setLoadingTutor(qid);
    try {
      const res = await api.aiExplain({
        question: item.questionObj?.question || '',
        correctAnswer: item.correctAnswer,
        studentAnswer: item.studentAnswer,
        solution: item.questionObj?.solution || '',
        topic: item.topic,
      });
      setTutorMap((p) => ({ ...p, [qid]: res.explanation }));
    } finally {
      setLoadingTutor(null);
    }
  };

  if (!data) {
    return (
      <AppShell pageTitle="Result Analysis">
        <div className="p-8 text-center text-sm text-slate-500">Loading detailed report...</div>
      </AppShell>
    );
  }

  const { result, detailedQuestions } = data;
  const ai = result.aiReport;

  return (
    <AppShell pageTitle="Detailed Result & AI Performance Analyst">
      <div className="mb-4">
        <Link href="/results" className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to All Results
        </Link>
      </div>

      <div className="rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-800 text-white p-6 mb-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-blue-200 uppercase tracking-wide flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-orange-500 text-white text-[10px] font-extrabold">
                {result.testCategory ||
                  (result.testId?.startsWith('PYQ_')
                    ? 'OFFICIAL PYQ PAPER'
                    : result.testId?.startsWith('SEC_')
                    ? 'SECTIONAL TEST'
                    : result.testId?.startsWith('CH_')
                    ? 'CHAPTER TEST'
                    : result.testId?.includes('FULL')
                    ? 'FULL LENGTH MOCK'
                    : 'MOCK TEST')}
              </span>
              <span>{result.paper} · {result.mode} · {result.syllabusVersion}</span>
            </div>
            <h1 className="text-2xl font-extrabold mt-1">{result.title}</h1>
            <div className="text-xs text-blue-100 mt-1">
              Submitted {new Date(result.submittedAt).toLocaleString()} · Time spent: {formatDuration(result.totalTimeSpentSec)}
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-3xl font-black">{result.score}</div>
              <div className="text-xs text-blue-200">out of {result.maxScore} marks</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-black">{result.accuracy}%</div>
              <div className="text-xs text-blue-200">Accuracy</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-black text-emerald-300">{ai?.readinessScore ?? 65}</div>
              <div className="text-xs text-blue-200">Readiness</div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Breakdown Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500">Positive Marks</div>
          <div className="text-xl font-extrabold text-emerald-600">+{result.positiveMarks}</div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500">Negative Loss (MCQ)</div>
          <div className="text-xl font-extrabold text-red-600">-{result.negativeMarksDeducted}</div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500">MCQ Accuracy</div>
          <div className="text-xl font-extrabold text-blue-600">{ai?.mcqAccuracy ?? 0}%</div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500">MSQ Accuracy</div>
          <div className="text-xl font-extrabold text-indigo-600">{ai?.msqAccuracy ?? 0}%</div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-[11px] font-bold text-slate-500">NAT Accuracy</div>
          <div className="text-xl font-extrabold text-purple-600">{ai?.natAccuracy ?? 0}%</div>
        </div>
      </div>

      {/* AI Performance Analyst + Subject Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 p-5 shadow-sm">
          <div className="flex items-center gap-2 font-extrabold text-purple-900 dark:text-purple-200 mb-3">
            <Sparkles className="w-5 h-5 text-purple-600" /> AI Performance Analyst Report
          </div>
          <ul className="space-y-2 text-xs text-slate-800 dark:text-slate-200 mb-4">
            {(ai?.insights || []).map((ins: string, idx: number) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 mt-1.5 shrink-0" />
                <MathText text={ins} />
              </li>
            ))}
          </ul>
          {ai?.recommendedTopics?.length > 0 && (
            <div className="pt-3 border-t border-purple-200 dark:border-purple-800">
              <div className="text-[11px] font-bold text-purple-900 dark:text-purple-200 mb-2">Recommended Focus Topics Before Next Mock:</div>
              <div className="flex flex-wrap gap-1.5">
                {ai.recommendedTopics.map((t: string) => (
                  <span key={t} className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-purple-200 text-[11px] font-semibold text-purple-800 dark:text-purple-300">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-bold text-sm mb-3">Subject-Wise Score %</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.breakdownBySubject || []} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="subject" width={120} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: any) => [`${v}%`, 'Score']} />
                <Bar dataKey="percentage" fill="#2563eb" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Question-by-Question Review */}
      <h2 className="font-bold text-lg mb-4">Question-by-Question Answer Key &amp; Solutions</h2>
      <div className="space-y-4">
        {detailedQuestions.map((item: any, idx: number) => {
          const q = item.questionObj;
          const icon =
            item.status === 'CORRECT' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : item.status === 'INCORRECT' ? (
              <XCircle className="w-5 h-5 text-red-600" />
            ) : (
              <MinusCircle className="w-5 h-5 text-slate-400" />
            );
          return (
            <div key={item.questionId} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {icon}
                  <span className="font-bold text-sm">Q.{idx + 1}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800">{item.questionType} · {item.marks}M</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">{item.source}</span>
                  <span className="text-xs text-slate-500">{item.subject}</span>
                </div>
                <span className={`text-xs font-extrabold ${item.awarded > 0 ? 'text-emerald-600' : item.awarded < 0 ? 'text-red-600' : 'text-slate-500'}`}>
                  {item.awarded > 0 ? `+${item.awarded}` : item.awarded} marks
                </span>
              </div>

              {q && <MathText text={q.question} className="text-sm" />}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">Your Response</div>
                  <div className="font-semibold">
                    {item.studentAnswer === null || item.studentAnswer === undefined || item.studentAnswer === ''
                      ? 'Not Attempted'
                      : Array.isArray(item.studentAnswer)
                      ? item.studentAnswer.join(' | ')
                      : String(item.studentAnswer)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[10px] font-bold uppercase text-emerald-700 mb-1">Official Correct Answer</div>
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                    {Array.isArray(item.correctAnswer) ? item.correctAnswer.join(' | ') : String(item.correctAnswer)}
                  </div>
                </div>
              </div>

              {q?.solution && (
                <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900 text-xs">
                  <div className="font-bold text-blue-800 dark:text-blue-300 mb-1">Step-by-Step Solution</div>
                  <MathText text={q.solution} />
                </div>
              )}

              <div className="flex justify-end">
                <button
                  onClick={() => askAiTutor(item)}
                  disabled={loadingTutor === item.questionId}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold border border-purple-200 transition"
                >
                  <Bot className="w-3.5 h-3.5" />
                  {loadingTutor === item.questionId ? 'Thinking...' : 'Ask AI Tutor'}
                </button>
              </div>

              {tutorMap[item.questionId] && (
                <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 text-xs">
                  <div className="font-bold text-purple-800 dark:text-purple-200 mb-1 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5" /> AI Tutor Guidance
                  </div>
                  <MathText text={tutorMap[item.questionId]} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
