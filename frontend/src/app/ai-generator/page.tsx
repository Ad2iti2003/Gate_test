'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import MathText from '@/components/MathText';
import { api } from '@/lib/api';
import { Question } from '@/lib/types';
import { Sparkles, CheckCircle2, XCircle, Cpu, ShieldCheck, ArrowRight } from 'lucide-react';

const TOPICS_BY_PAPER: Record<string, Record<string, string[]>> = {
  DA: {
    'Probability and Statistics': ['Bayes Theorem', 'Conditional Probability', 'Poisson Distribution', 'Variance & Expectation'],
    'Linear Algebra': ['Eigenvalues & Eigenvectors', 'Determinant & Trace', 'Rank & Nullity', 'SVD'],
    'Calculus and Optimization': ['Maxima & Minima', 'Gradients', 'Lagrange Multipliers'],
    'Machine Learning': ['Decision Trees & Entropy', 'SVM Margin', 'Ridge & Lasso', 'PCA'],
    'Artificial Intelligence': ['A* Search', 'Minimax', 'Bayesian Networks'],
  },
  CS: {
    'Computer Organization and Architecture': ['Cache Memory & AMAT', 'Pipelining & Speedup'],
    'Algorithms': ['Master Theorem & Recurrences', 'Dijkstra Shortest Path'],
    'Operating Systems': ['Deadlocks & Banker Algorithm', 'Virtual Memory EMAT'],
    'Databases': ['BCNF & 3NF', 'Transactions & 2PL'],
  },
};

export default function AiGeneratorPage() {
  const [paper, setPaper] = useState<'DA' | 'CS'>('DA');
  const [syllabusVersion, setSyllabusVersion] = useState('GATE_2027');
  const [subject, setSubject] = useState('Probability and Statistics');
  const [topic, setTopic] = useState('Bayes Theorem');
  const [questionType, setQuestionType] = useState<'NAT' | 'MCQ' | 'MSQ'>('NAT');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [marks, setMarks] = useState<1 | 2>(2);
  const [count, setCount] = useState(1);
  const [referencePyqText, setReferencePyqText] = useState('');
  const [generating, setGenerating] = useState(false);
  const [engineUsed, setEngineUsed] = useState('');
  const [generated, setGenerated] = useState<Question[]>([]);

  // SymPy Calculator Verifier
  const [expr, setExpr] = useState('(0.3*0.04)/(0.3*0.04 + 0.5*0.02 + 0.2*0.05)');
  const [expected, setExpected] = useState('0.375');
  const [verifyRes, setVerifyRes] = useState<any>(null);

  const handlePaperChange = (p: 'DA' | 'CS') => {
    setPaper(p);
    const firstSubj = Object.keys(TOPICS_BY_PAPER[p])[0];
    setSubject(firstSubj);
    setTopic(TOPICS_BY_PAPER[p][firstSubj][0]);
  };

  const handleSubjectChange = (s: string) => {
    setSubject(s);
    setTopic(TOPICS_BY_PAPER[paper][s]?.[0] || '');
  };

  const runGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await api.aiGenerate({
        paper,
        syllabusVersion,
        subject,
        topic,
        questionType,
        difficulty,
        marks,
        count,
        referencePyqText,
        saveToPending: true,
      });
      setGenerated(res.questions || []);
      setEngineUsed(res.engineUsed || '');
    } catch (err: any) {
      alert(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const runSympyCheck = async () => {
    try {
      const res = await api.aiVerify({
        expression: expr,
        expected: expected ? Number(expected) : undefined,
        tolerance: 0.01,
      });
      setVerifyRes(res);
    } catch (err: any) {
      setVerifyRes({ verified: false, notes: err.message });
    }
  };

  return (
    <AppShell pageTitle="AI Question Generator Lab">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-purple-600" /> AI Question Generator &amp; SymPy Verifier
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Concept-level generation (not number-swapping!). Every generated question enters <strong>PENDING</strong> admin review before joining official mocks.
          </p>
        </div>
        <Link href="/admin" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold">
          Open Approval Queue <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Generation Form */}
        <form onSubmit={runGenerate} className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Paper</label>
              <select value={paper} onChange={(e) => handlePaperChange(e.target.value as 'DA' | 'CS')} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="DA">GATE DA</option>
                <option value="CS">GATE CS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Syllabus Version</label>
              <select value={syllabusVersion} onChange={(e) => setSyllabusVersion(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 text-sm font-semibold">
                <option value="GATE_2027">GATE 2027 (Default)</option>
                <option value="GATE_2026">GATE 2026</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Batch Count</label>
              <input type="number" min={1} max={5} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Subject</label>
              <select value={subject} onChange={(e) => handleSubjectChange(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                {Object.keys(TOPICS_BY_PAPER[paper]).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Topic / Concept</label>
              <select value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                {(TOPICS_BY_PAPER[paper][subject] || []).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Type</label>
              <select value={questionType} onChange={(e) => setQuestionType(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="NAT">NAT (SymPy Verified)</option>
                <option value="MCQ">MCQ</option>
                <option value="MSQ">MSQ (Human Review)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Difficulty</label>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Marks</label>
              <select value={marks} onChange={(e) => setMarks(Number(e.target.value) as 1 | 2)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value={1}>1 Mark</option>
                <option value={2}>2 Marks</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Reference PYQ Statement (optional — extracts structure &amp; checks originality)</label>
            <textarea
              rows={2}
              value={referencePyqText}
              onChange={(e) => setReferencePyqText(e.target.value)}
              placeholder="Paste a PYQ stem so the engine extracts concept, math ops, and guards against near-duplicate copying..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
          >
            <Sparkles className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            {generating ? 'Synthesizing & Running SymPy Verification...' : 'Generate New Concept Question(s)'}
          </button>
        </form>

        {/* Live SymPy Deterministic Verifier */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3 h-fit">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Cpu className="w-4 h-4 text-emerald-600" /> Live SymPy Math Verifier
          </div>
          <p className="text-xs text-slate-500">
            Deterministically verify any numerical answer expression using Python SymPy on port <code>8000</code>.
          </p>
          <div>
            <label className="block text-[11px] font-bold mb-1">Symbolic Expression</label>
            <input
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1">Expected Value (optional)</label>
            <input
              value={expected}
              onChange={(e) => setExpected(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
            />
          </div>
          <button
            onClick={runSympyCheck}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            Verify with SymPy
          </button>
          {verifyRes && (
            <div className={`p-3 rounded-xl border text-xs ${verifyRes.verified ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
              <div className="font-bold flex items-center gap-1.5">
                {verifyRes.verified ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {verifyRes.verified ? 'Verified Match' : 'Verification Failed / Offline'}
              </div>
              <div className="mt-1">{verifyRes.notes}</div>
            </div>
          )}
        </div>
      </div>

      {/* Generated Output Cards */}
      {generated.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg">Generated Output ({generated.length}) — Queued as PENDING</h2>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-purple-100 text-purple-700">Engine: {engineUsed}</span>
          </div>
          {generated.map((q) => (
            <div key={q.questionId} className="rounded-2xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.questionId}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">PENDING APPROVAL</span>
                <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700">{q.questionType} · {q.marks}M · {q.difficulty}</span>
                <span className="text-slate-500">{q.syllabusVersion} · {q.cognitiveSkill}</span>
              </div>

              <MathText text={q.question} className="text-sm" />

              {q.options?.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {q.options.map((o, i) => (
                    <div key={i} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                      <strong>{String.fromCharCode(65 + i)}.</strong> <MathText text={o} className="inline" />
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs space-y-1.5">
                <div className="font-bold text-emerald-800 dark:text-emerald-300">
                  Correct Answer: <span className="font-mono">{Array.isArray(q.correctAnswer) ? q.correctAnswer.join(' | ') : String(q.correctAnswer)}</span>
                </div>
                <MathText text={q.solution || ''} />
              </div>

              {q.validationChecklist && q.validationChecklist.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] font-bold text-slate-600 mb-2 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Automated Validation Pipeline
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.validationChecklist.map((c, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-[11px] p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        {c.passed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" /> : <XCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />}
                        <div>
                          <div className="font-semibold">{c.check}</div>
                          <div className="text-slate-500">{c.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
