'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import MathText from '@/components/MathText';
import { api } from '@/lib/api';
import { Question } from '@/lib/types';
import { Search, Bookmark, Flag, Eye, EyeOff, CheckCircle2, Sparkles } from 'lucide-react';

export default function PyqPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [counts, setCounts] = useState<any>({});
  const [filters, setFilters] = useState({
    paper: 'ALL',
    source: 'ALL',
    questionType: 'ALL',
    difficulty: 'ALL',
    validationStatus: 'APPROVED',
    q: '',
  });
  const [openSolutions, setOpenSolutions] = useState<Record<string, boolean>>({});
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    api.getQuestions(filters).then((res) => {
      setQuestions(res.questions || []);
      setCounts(res.counts || {});
    });
  }, [filters]);

  const toggleBookmark = async (questionId: string) => {
    if (bookmarked[questionId]) {
      await api.removeBookmark(questionId);
      setBookmarked((p) => ({ ...p, [questionId]: false }));
    } else {
      await api.addBookmark(questionId, 'Saved from PYQ Database');
      setBookmarked((p) => ({ ...p, [questionId]: true }));
    }
  };

  const reportIssue = async (questionId: string) => {
    const reason = window.prompt('Describe the issue or correction needed for this question:');
    if (!reason) return;
    await api.createReport(questionId, reason);
    alert('Thank you! Error report sent to Admin Review Queue.');
  };

  const badgeStyle = (source: string) => {
    switch (source) {
      case 'PYQ':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300';
      case 'AI_GENERATED':
        return 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300';
      case 'ISRO':
        return 'bg-indigo-100 text-indigo-700';
      case 'PSU':
        return 'bg-emerald-100 text-emerald-700';
      default:
        return 'bg-orange-100 text-orange-700';
    }
  };

  return (
    <AppShell pageTitle="PYQ & Question Bank Database">
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">PYQ Database &amp; Practice Bank</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Strictly separated source classifications: GATE PYQs, SymPy-verified AI questions, ISRO, PSU, and Railway practice pools.
        </p>
      </div>

      {/* Source Summary Pills */}
      <div className="flex flex-wrap gap-2 mb-4">
        {[
          { k: 'ALL', l: `All (${counts.total ?? 0})` },
          { k: 'PYQ', l: `GATE PYQs (${counts.pyq ?? 0})` },
          { k: 'AI_GENERATED', l: `AI Generated (${counts.ai ?? 0})` },
          { k: 'ISRO', l: `ISRO Sci/Eng (${counts.isro ?? 0})` },
          { k: 'PSU', l: `PSU Exams (${counts.psu ?? 0})` },
          { k: 'RAILWAY', l: `Railway JE/Tech (${counts.railway ?? 0})` },
        ].map((item) => (
          <button
            key={item.k}
            onClick={() => setFilters((f) => ({ ...f, source: item.k }))}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
              filters.source === item.k
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {item.l}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 mb-5 grid grid-cols-1 md:grid-cols-5 gap-3 shadow-sm">
        <div className="md:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder="Search keyword, topic, or questionId..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
        </div>
        <select
          value={filters.paper}
          onChange={(e) => setFilters((f) => ({ ...f, paper: e.target.value }))}
          className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
        >
          <option value="ALL">Paper: All (DA & CS)</option>
          <option value="DA">GATE DA</option>
          <option value="CS">GATE CS</option>
        </select>
        <select
          value={filters.questionType}
          onChange={(e) => setFilters((f) => ({ ...f, questionType: e.target.value }))}
          className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
        >
          <option value="ALL">Type: All (MCQ/MSQ/NAT)</option>
          <option value="MCQ">MCQ</option>
          <option value="MSQ">MSQ</option>
          <option value="NAT">NAT</option>
        </select>
        <select
          value={filters.difficulty}
          onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))}
          className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
        >
          <option value="ALL">Difficulty: All</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      {/* Question List */}
      <div className="space-y-4">
        {questions.map((q) => {
          const isOpen = !!openSolutions[q.questionId];
          return (
            <div key={q.questionId} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">{q.questionId}</span>
                  <span className={`px-2 py-0.5 rounded-full ${badgeStyle(q.source)}`}>
                    {q.source === 'AI_GENERATED' ? 'AI GENERATED' : q.source}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">{q.questionType}</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">{q.marks}M · neg: {q.negativeMarks > 0 ? `-${q.negativeMarks}` : '0'}</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">{q.syllabusVersion}</span>
                  <span className="text-slate-500 font-medium">{q.paper} · {q.subject} · {q.topic}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleBookmark(q.questionId)}
                    title="Bookmark question"
                    className={`p-1.5 rounded-lg border transition ${
                      bookmarked[q.questionId]
                        ? 'bg-amber-50 border-amber-300 text-amber-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Bookmark className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => reportIssue(q.questionId)}
                    title="Report error"
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-red-50 hover:text-red-600 transition"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <MathText text={q.question} className="text-sm text-slate-800 dark:text-slate-100" />

              {q.options && q.options.length > 0 && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                  {q.options.map((opt, i) => (
                    <div key={i} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 text-xs flex items-start gap-2">
                      <span className="font-bold text-slate-500 shrink-0">{String.fromCharCode(65 + i)}.</span>
                      <MathText text={opt} />
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  {q.source === 'AI_GENERATED' ? <Sparkles className="w-3.5 h-3.5 text-purple-500" /> : <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />}
                  <span>
                    {q.attribution || 'Verified Archive'}
                    {q.originalYear ? ` · ${q.originalPaperSet || ''} Q.${q.originalQuestionNo}` : ''}
                  </span>
                </div>
                <button
                  onClick={() => setOpenSolutions((p) => ({ ...p, [q.questionId]: !isOpen }))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-100 transition"
                >
                  {isOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {isOpen ? 'Hide Solution' : 'View Answer & Solution'}
                </button>
              </div>

              {isOpen && (
                <div className="mt-3 p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-2 text-xs">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300">
                    Correct Answer:{' '}
                    <span className="font-mono bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-emerald-200">
                      {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(' | ') : String(q.correctAnswer)}
                    </span>
                    {q.natTolerance !== null && q.natTolerance !== undefined && q.questionType === 'NAT' && (
                      <span className="ml-2 text-[11px] font-normal text-slate-600">(tolerance ±{q.natTolerance})</span>
                    )}
                  </div>
                  <MathText text={q.solution || 'No explanation provided.'} className="text-slate-700 dark:text-slate-200" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AppShell>
  );
}
