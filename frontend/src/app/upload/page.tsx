'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import MathText from '@/components/MathText';
import { api } from '@/lib/api';
import {
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileUp,
  Save,
  ArrowRight,
} from 'lucide-react';

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export default function UploadQuestionsPage() {
  const [tab, setTab] = useState<'SINGLE' | 'DOC' | 'BULK'>('DOC');
  const [docBusy, setDocBusy] = useState(false);
  const [docResult, setDocResult] = useState<{ ok: boolean; msg: string; items?: any[] } | null>(null);

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocBusy(true);
    setDocResult(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const res = await api.importDoc({
        filename: file.name,
        contentBase64: dataUrl,
        paper,
        examYear: 2027,
        subject,
        autoSolve: autoSolveMissing,
        saveToDb: true,
      });
      setDocResult({
        ok: true,
        msg: `Extracted ${res.extractedCount} question(s) from "${res.filename}" — AI auto-solved ${res.autoSolvedCount} answer(s) & saved to MongoDB!`,
        items: res.imported || [],
      });
    } catch (err: any) {
      setDocResult({ ok: false, msg: `Error: ${err.message}` });
    } finally {
      setDocBusy(false);
      e.target.value = '';
    }
  };

  // Single question form
  const [paper, setPaper] = useState<'DA' | 'CS'>('DA');
  const [subject, setSubject] = useState('Linear Algebra');
  const [topic, setTopic] = useState('Determinant & Trace');
  const [questionType, setQuestionType] = useState<'NAT' | 'MCQ' | 'MSQ'>('NAT');
  const [marks, setMarks] = useState<1 | 2>(2);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [question, setQuestion] = useState(
    'Find the determinant of matrix [[3, 2], [1, 4]]'
  );
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [solution, setSolution] = useState('');
  const [solveMeta, setSolveMeta] = useState<any>(null);
  const [solving, setSolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // Bulk CSV / file import
  const [autoSolveMissing, setAutoSolveMissing] = useState(true);
  const [csvText, setCsvText] = useState(
    'DA,2027,Linear Algebra,Determinant,NAT,2,PYQ,"Find determinant of [[2,1],[3,4]]","","",""\n' +
    'CS,2027,Computer Networks,Subnetting,NAT,1,PYQ,"How many usable IPv4 host addresses are in a /26 subnet?","","",""\n' +
    'CS,2027,Operating Systems,Scheduling,MCQ,1,PYQ,"Which scheduler is non-preemptive?","FCFS|SRTF|RR|MLFQ","",""'
  );
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResult, setBulkResult] = useState<{ ok: boolean; msg: string; items?: any[] } | null>(null);

  const runAiSolve = async () => {
    if (!question.trim()) return;
    setSolving(true);
    setSolveMeta(null);
    setSaveMsg('');
    try {
      const opts = questionType === 'NAT' ? [] : [optA, optB, optC, optD].filter((x) => x.trim());
      const res = await api.aiSolve({
        question,
        options: opts,
        questionType,
        subject,
      });
      setSolveMeta(res);
      if (res.solved && res.correctAnswer !== undefined && res.correctAnswer !== '') {
        setCorrectAnswer(
          Array.isArray(res.correctAnswer)
            ? res.correctAnswer.join(' | ')
            : String(res.correctAnswer)
        );
      }
      if (res.solution) setSolution(res.solution);
    } catch (e: any) {
      setSolveMeta({ solved: false, confidence: 'LOW', notes: e.message });
    } finally {
      setSolving(false);
    }
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setSaving(true);
    setSaveMsg('');
    try {
      const opts = questionType === 'NAT' ? [] : [optA, optB, optC, optD].filter((x) => x.trim());
      let ans: any = correctAnswer.trim();
      if (questionType === 'MSQ') {
        ans = ans.split('|').map((x: string) => x.trim()).filter(Boolean);
      } else if (questionType === 'NAT' && ans !== '' && !Number.isNaN(Number(ans))) {
        ans = Number(ans);
      }
      const { question: saved } = await api.createQuestion({
        paper,
        examYear: 2027,
        subject,
        topic,
        questionType,
        marks,
        difficulty,
        source: solveMeta?.solved ? 'AI_GENERATED' : 'PYQ',
        examMode: 'GATE',
        syllabusVersion: 'GATE_2027',
        question,
        options: opts,
        correctAnswer: ans,
        solution,
        validationStatus: ans === '' || solveMeta?.needsHumanReview ? 'PENDING' : 'APPROVED',
        attribution: solveMeta?.solved
          ? `User Uploaded (AI Auto-Solved via ${solveMeta.engine})`
          : 'User Uploaded Question',
        verification: solveMeta
          ? {
              verified: solveMeta.confidence === 'HIGH',
              engine: solveMeta.engine,
              computedAnswer: solveMeta.correctAnswer,
              notes: solveMeta.notes,
            }
          : null,
      });
      setSaveMsg(`Saved ${saved.questionId} (${saved.validationStatus})!`);
    } catch (err: any) {
      setSaveMsg(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const parsed = JSON.parse(text);
          if (Array.isArray(parsed)) {
            const lines = parsed.map((q) => {
              const opts = Array.isArray(q.options) ? q.options.join('|') : q.options || '';
              return `${q.paper || 'DA'},${q.examYear || 2027},"${q.subject || 'General'}","${q.topic || 'Uploaded'}",${q.questionType || 'NAT'},${q.marks || 1},${q.source || 'PYQ'},"${String(q.question || '').replace(/"/g, '""')}","${opts}","${q.correctAnswer || ''}","${String(q.solution || '').replace(/"/g, '""')}"`;
            });
            setCsvText(lines.join('\n'));
          }
        } catch {
          alert('Invalid JSON file.');
        }
      } else {
        setCsvText(text);
      }
    };
    reader.readAsText(file);
  };

  const handleBulkImport = async () => {
    setBulkBusy(true);
    setBulkResult(null);
    try {
      const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const rows = lines.map((line) => {
        const parts = parseCsvLine(line);
        // Support plain 1-question-per-line paste too!
        if (parts.length < 4) {
          return {
            paper,
            examYear: 2027,
            subject,
            topic: 'User Uploaded',
            questionType: 'NAT',
            marks: 2,
            source: 'PYQ',
            question: line,
            options: [],
            correctAnswer: '',
            solution: '',
            syllabusVersion: 'GATE_2027',
          };
        }
        return {
          paper: parts[0] || 'DA',
          examYear: Number(parts[1]) || 2027,
          subject: parts[2] || 'General Aptitude',
          topic: parts[3] || 'Uploaded',
          questionType: parts[4] || 'MCQ',
          marks: Number(parts[5]) || 1,
          source: parts[6] || 'PYQ',
          question: parts[7] || '',
          options: parts[8] ? parts[8].split('|').map((s) => s.trim()).filter(Boolean) : [],
          correctAnswer: parts[9] || '',
          solution: parts[10] || '',
          syllabusVersion: 'GATE_2027',
        };
      });

      const res = await api.importCsv(rows, autoSolveMissing);
      setBulkResult({
        ok: true,
        msg: `Imported ${res.importedCount} question(s) — AI auto-solved ${res.autoSolvedCount} blank answer(s)!`,
        items: res.imported || [],
      });
    } catch (e: any) {
      setBulkResult({ ok: false, msg: `Error: ${e.message}` });
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <AppShell pageTitle="Upload Your Own Questions (AI Auto-Solve)">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Upload className="w-6 h-6 text-blue-600" /> Upload My Questions (AI Finds the Answer)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Leave the correct answer blank — our Python <strong>SymPy + AI Auto-Solver</strong> calculates the answer and step-by-step solution automatically.
          </p>
        </div>
        <Link href="/admin" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-bold shrink-0">
          Admin Review Queue <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        <button
          onClick={() => setTab('DOC')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
            tab === 'DOC' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
          }`}
        >
          PDF / DOCX / DOC Upload (AI Auto-Solve)
        </button>
        <button
          onClick={() => setTab('SINGLE')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
            tab === 'SINGLE' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
          }`}
        >
          Single Question + AI Auto-Solve
        </button>
        <button
          onClick={() => setTab('BULK')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
            tab === 'BULK' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
          }`}
        >
          Bulk CSV / JSON Paste
        </button>
      </div>

      {tab === 'DOC' ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5 max-w-4xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Target Paper</label>
              <select value={paper} onChange={(e) => setPaper(e.target.value as 'DA' | 'CS')} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="DA">GATE DA</option>
                <option value="CS">GATE CS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Subject Label</label>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Probability & Statistics" className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-purple-800 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/30 px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-900 w-fit">
            <input type="checkbox" checked={autoSolveMissing} onChange={(e) => setAutoSolveMissing(e.target.checked)} className="accent-purple-600" />
            Auto-solve missing answers using Python SymPy &amp; AI before saving to MongoDB
          </label>

          <label className={`flex flex-col items-center justify-center p-10 rounded-2xl border-2 border-dashed border-blue-400 bg-blue-50/40 dark:bg-blue-950/20 cursor-pointer hover:bg-blue-100/40 transition text-center ${docBusy ? 'opacity-60 pointer-events-none' : ''}`}>
            <FileUp className={`w-10 h-10 text-blue-600 mb-3 ${docBusy ? 'animate-bounce' : ''}`} />
            <div className="font-extrabold text-slate-900 dark:text-white text-base">
              {docBusy ? 'Reading Document & Auto-Solving Questions...' : 'Click to Upload PDF, DOCX, or DOC File'}
            </div>
            <p className="text-xs text-slate-500 mt-1 max-w-md">
              Supports numbered questions (<code>Q.1</code>, <code>1.</code>), options <code>(A)-(D)</code>, and optional <code>Answer: ...</code> lines. Questions without answers are automatically solved by SymPy / AI.
            </p>
            <input type="file" accept=".pdf,.docx,.doc,.txt" onChange={handleDocUpload} className="hidden" />
          </label>

          {docResult && (
            <div className={`p-4 rounded-xl border text-xs space-y-2 ${docResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-800'}`}>
              <div className="font-bold">{docResult.msg}</div>
              {docResult.items && docResult.items.length > 0 && (
                <div className="max-h-72 overflow-y-auto space-y-1.5 pt-2 border-t border-emerald-200">
                  {docResult.items.map((it: any) => (
                    <div key={it.questionId} className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-emerald-100">
                      <span className="truncate max-w-lg font-medium">{it.question}</span>
                      <span className="font-mono font-bold text-emerald-700">
                        Ans: {Array.isArray(it.correctAnswer) ? it.correctAnswer.join('|') : String(it.correctAnswer || 'PENDING')} · {it.validationStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : tab === 'SINGLE' ? (
        <form onSubmit={handleSaveSingle} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5 max-w-4xl">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Paper</label>
              <select value={paper} onChange={(e) => setPaper(e.target.value as 'DA' | 'CS')} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="DA">GATE DA</option>
                <option value="CS">GATE CS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Type</label>
              <select value={questionType} onChange={(e) => setQuestionType(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="NAT">NAT (Numeric)</option>
                <option value="MCQ">MCQ (Single)</option>
                <option value="MSQ">MSQ (Multi)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Marks</label>
              <select value={marks} onChange={(e) => setMarks(Number(e.target.value) as 1 | 2)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value={1}>1 Mark</option>
                <option value={2}>2 Marks</option>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Subject</label>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Topic</label>
              <input value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Question Statement (supports LaTeX `$...$`)</label>
            <textarea
              rows={3}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. A cache has 95% hit rate, 2 ns hit time, and 60 ns miss penalty. Find AMAT."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <span className="text-slate-500 font-semibold mr-1">Try examples:</span>
              {[
                { label: 'Matrix det', text: 'Find the determinant of matrix [[3, 2], [1, 4]]', s: 'Linear Algebra' },
                { label: 'Cache AMAT', text: 'A cache has 92% hit rate, 2 ns hit time, and 50 ns miss penalty. Compute AMAT.', s: 'Computer Organization and Architecture' },
                { label: 'CIDR /27', text: 'How many usable IPv4 host addresses exist in a /27 subnet?', s: 'Computer Networks' },
                { label: 'Global Min', text: 'Find global minimum of f(x) = 2x^2 - 8x + 15', s: 'Calculus and Optimization' },
                { label: 'SVM Margin', text: 'A linear SVM has weight vector w = [3, 4]. Compute the margin width.', s: 'Machine Learning' },
              ].map((ex) => (
                <button
                  type="button"
                  key={ex.label}
                  onClick={() => {
                    setQuestion(ex.text);
                    setSubject(ex.s);
                    setQuestionType('NAT');
                    setCorrectAnswer('');
                    setSolution('');
                    setSolveMeta(null);
                  }}
                  className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100 text-slate-700 dark:text-slate-200 font-medium"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>

          {questionType !== 'NAT' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
              <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
          )}

          {/* AI Auto-Solve Trigger */}
          <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-purple-900 dark:text-purple-200">
                Don&apos;t know the answer? Let AI &amp; SymPy solve it automatically:
              </div>
              <button
                type="button"
                onClick={runAiSolve}
                disabled={solving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition"
              >
                <Sparkles className={`w-4 h-4 ${solving ? 'animate-spin' : ''}`} />
                {solving ? 'Solving with SymPy / AI...' : 'AI Auto-Solve & Fill Answer'}
              </button>
            </div>

            {solveMeta && (
              <div className={`p-3 rounded-lg text-xs border ${solveMeta.solved ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                <div className="font-bold flex items-center gap-1.5">
                  {solveMeta.solved ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-amber-600" />}
                  {solveMeta.solved ? `Solved! Engine: ${solveMeta.engine} (Confidence: ${solveMeta.confidence})` : 'Needs LLM key or manual confirmation'}
                </div>
                <div className="mt-1">{solveMeta.notes}</div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Correct Answer (auto-filled by AI, editable)</label>
              <input
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
                placeholder="Click 'AI Auto-Solve' or type manually"
                className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 text-sm font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Step-by-Step Solution (auto-filled by AI)</label>
              <textarea
                rows={2}
                value={solution}
                onChange={(e) => setSolution(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>

          {solution && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
              <div className="font-bold text-slate-500 mb-1">Rendered Solution Preview:</div>
              <MathText text={solution} />
            </div>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
            >
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save to Question Bank'}
            </button>
            {saveMsg && <span className="text-xs font-bold text-emerald-600">{saveMsg}</span>}
          </div>
        </form>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-base">Upload CSV / JSON / TXT or Paste Questions</h2>
              <p className="text-xs text-slate-500">
                Leave the answer column empty (or paste 1 plain question per line) — AI &amp; SymPy will solve missing answers automatically!
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-bold cursor-pointer hover:bg-blue-100/60">
              <FileUp className="w-4 h-4" /> Choose .csv / .json / .txt
              <input type="file" accept=".csv,.json,.txt" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-purple-800 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/30 px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-900 w-fit">
            <input type="checkbox" checked={autoSolveMissing} onChange={(e) => setAutoSolveMissing(e.target.checked)} className="accent-purple-600" />
            Auto-solve missing answers using Python SymPy &amp; AI before saving
          </label>

          <textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
          />

          <button
            onClick={handleBulkImport}
            disabled={bulkBusy}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" /> {bulkBusy ? 'Auto-Solving & Importing...' : 'Import & Auto-Solve Missing Answers'}
          </button>

          {bulkResult && (
            <div className={`p-4 rounded-xl border text-xs space-y-2 ${bulkResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-800'}`}>
              <div className="font-bold">{bulkResult.msg}</div>
              {bulkResult.items && bulkResult.items.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-emerald-200">
                  {bulkResult.items.map((it) => (
                    <div key={it.questionId} className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-emerald-100">
                      <span className="truncate max-w-md font-medium">{it.question}</span>
                      <span className="font-mono font-bold text-emerald-700">
                        Ans: {String(it.correctAnswer || 'PENDING')} · {it.validationStatus}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
