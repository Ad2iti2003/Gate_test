'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { MockTest } from '@/lib/types';
import { Clock, FileText, Play, ShieldAlert, Layers, Sparkles } from 'lucide-react';

const MODES = [
  { key: 'ALL', label: 'All Modes' },
  { key: 'GATE', label: 'GATE Mode (Strict 2027)' },
  { key: 'ISRO', label: 'ISRO Mode' },
  { key: 'PSU', label: 'PSU Mode' },
  { key: 'RAILWAY', label: 'Railway Mode' },
  { key: 'COMBINED', label: 'Combined Practice' },
];

export default function ExamsPage() {
  const router = useRouter();
  const [tests, setTests] = useState<MockTest[]>([]);
  const [mode, setMode] = useState('ALL');
  const [paper, setPaper] = useState('ALL');
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  useEffect(() => {
    api.getMockTests({ mode, paper }).then((res) => setTests(res.mockTests || []));
  }, [mode, paper]);

  const startTest = async (testId: string) => {
    setLaunchingId(testId);
    try {
      const { attempt } = await api.startAttempt({ testId });
      router.push(`/exam/${attempt.attemptId}`);
    } catch (e: any) {
      alert(e.message);
      setLaunchingId(null);
    }
  };

  return (
    <AppShell pageTitle="Mock Tests & Exam Modes">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Mock Test Engine</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Separate pools strictly prevent mixing ISRO/PSU/Railway questions into official GATE 2027 mock tests.
          </p>
        </div>
        <Link
          href="/custom-test"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition shrink-0"
        >
          <Sparkles className="w-4 h-4" /> Build Custom 70:30 Test
        </Link>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        {MODES.map((m) => (
          <button
            key={m.key}
            onClick={() => setMode(m.key)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              mode === m.key
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            {m.label}
          </button>
        ))}

        <select
          value={paper}
          onChange={(e) => setPaper(e.target.value)}
          className="ml-auto px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
        >
          <option value="ALL">All Papers (DA & CS)</option>
          <option value="DA">GATE DA</option>
          <option value="CS">GATE CS</option>
        </select>
      </div>

      <div className="mb-5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          <strong>Pool Purity Rule:</strong> Only <strong>APPROVED</strong> questions enter official mock tests. Negative marking applies strictly to <strong>MCQ</strong> (1M: -1/3, 2M: -2/3). Zero negative marking for <strong>MSQ</strong> and <strong>NAT</strong>.
        </span>
      </div>

      {/* Test Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {tests.map((t) => {
          const pyqPct = Math.round((t.pyqRatio || 0) * 100);
          const aiPct = Math.round((t.aiRatio || 0) * 100);
          const isGate = t.mode === 'GATE';
          return (
            <div key={t.testId} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                  t.mode === 'GATE'
                    ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                    : t.mode === 'ISRO'
                    ? 'bg-indigo-100 text-indigo-700'
                    : t.mode === 'PSU'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-orange-100 text-orange-700'
                }`}>
                  {t.mode} MODE
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {t.paper} · {t.syllabusVersion.replace('_', ' ')}
                </span>
              </div>

              <h3 className="font-bold text-slate-900 dark:text-white text-base leading-snug">{t.title}</h3>

              <div className="mt-3 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> {t.totalQuestions} Qs</span>
                <span className="inline-flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> {t.totalMarks} Marks</span>
                <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {t.durationMinutes} min</span>
              </div>

              {isGate ? (
                <div className="mt-4">
                  <div className="flex justify-between text-[11px] font-semibold mb-1">
                    <span className="text-blue-700 dark:text-blue-300">PYQ: {t.composition?.pyqCount ?? 0} ({pyqPct}%)</span>
                    <span className="text-purple-700 dark:text-purple-300">AI New: {t.composition?.aiCount ?? 0} ({aiPct}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                    <div className="bg-blue-600 h-full" style={{ width: `${pyqPct}%` }} />
                    <div className="bg-purple-500 h-full" style={{ width: `${aiPct}%` }} />
                  </div>
                </div>
              ) : (
                <div className="mt-4 text-[11px] font-semibold text-slate-500 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-lg">
                  Recruitment Pool: {t.composition?.externalCount ?? t.totalQuestions} attributed practice questions
                </div>
              )}

              <button
                onClick={() => startTest(t.testId)}
                disabled={launchingId === t.testId}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
              >
                <Play className="w-3.5 h-3.5" />
                {launchingId === t.testId ? 'Initializing CBT...' : 'Launch GATE CBT Interface'}
              </button>
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
