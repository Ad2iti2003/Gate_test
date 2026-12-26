'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { api, formatDuration } from '@/lib/api';
import { ResultDoc } from '@/lib/types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { ArrowRight, Clock, Award, TrendingUp } from 'lucide-react';

export default function ResultsListPage() {
  const [results, setResults] = useState<ResultDoc[]>([]);

  useEffect(() => {
    api.getResults().then((res) => setResults(res.results || []));
  }, []);

  const chartData = [...results].reverse().map((r, i) => ({
    name: `#${i + 1} ${r.paper}`,
    score: r.percentage,
    accuracy: r.accuracy,
  }));

  return (
    <AppShell pageTitle="Test Results & Analytics">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Test Results &amp; Attempt Comparison</h1>
        <p className="text-sm text-slate-500">Review every completed mock test with full AI performance diagnostics and step-by-step solutions.</p>
      </div>

      {chartData.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm mb-6">
          <div className="flex items-center gap-2 font-bold text-sm mb-4">
            <TrendingUp className="w-4 h-4 text-blue-600" /> Previous Attempt Comparison (Score % vs Accuracy %)
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="score" name="Score %" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="accuracy" name="Accuracy %" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {results.map((r) => (
          <div key={r.resultId} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold mb-1.5">
                <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 uppercase tracking-wide">
                  {r.testCategory ||
                    (r.testId?.startsWith('PYQ_')
                      ? 'OFFICIAL PYQ PAPER'
                      : r.testId?.startsWith('SEC_')
                      ? 'SECTIONAL TEST'
                      : r.testId?.startsWith('CH_')
                      ? 'CHAPTER TEST'
                      : r.testId?.includes('FULL')
                      ? 'FULL LENGTH MOCK'
                      : 'TOPIC DRILL')}
                </span>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700">{r.paper}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{r.mode}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">{r.syllabusVersion}</span>
                <span className="text-slate-500">{new Date(r.submittedAt).toLocaleString()}</span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">{r.title}</h3>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1.5">
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {formatDuration(r.totalTimeSpentSec)}</span>
                <span className="text-emerald-600 font-semibold">{r.correct} Correct</span>
                <span className="text-red-600 font-semibold">{r.incorrect} Incorrect (-{r.negativeMarksDeducted} neg)</span>
                <span>{r.unattempted} Skipped</span>
                <span className="inline-flex items-center gap-1 text-purple-600 font-semibold"><Award className="w-3.5 h-3.5" /> Readiness {r.aiReport?.readinessScore ?? 65}/100</span>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-right">
                <div className="text-2xl font-extrabold text-blue-600">{r.percentage}%</div>
                <div className="text-xs text-slate-500 font-semibold">{r.score} / {r.maxScore} marks</div>
              </div>
              <Link
                href={`/results/${r.attemptId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
              >
                Full Analysis <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
