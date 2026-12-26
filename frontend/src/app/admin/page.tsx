'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import MathText from '@/components/MathText';
import { api } from '@/lib/api';
import { ShieldCheck, CheckCircle2, XCircle, Upload, Flag, FileText, Users, Layers, Sparkles } from 'lucide-react';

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

export default function AdminPage() {
  const [overview, setOverview] = useState<any>(null);
  const [autoSolve, setAutoSolve] = useState(true);
  const [csvText, setCsvText] = useState(
    'DA,2027,Linear Algebra,Determinant,NAT,2,AI_GENERATED,"Find determinant of [[2,1],[3,4]]","","",""\nCS,2027,Operating Systems,Scheduling,MCQ,1,PYQ,"Which scheduler is non-preemptive?","FCFS|SRTF|RR|MLFQ","",""'
  );
  const [importMsg, setImportMsg] = useState('');

  // Inline "Import My Own Question" form state
  const [myQ, setMyQ] = useState({
    paper: 'DA' as 'DA' | 'CS',
    subject: 'Linear Algebra',
    topic: 'Determinant',
    questionType: 'NAT' as 'NAT' | 'MCQ' | 'MSQ',
    marks: 2 as 1 | 2,
    difficulty: 'Medium' as 'Easy' | 'Medium' | 'Hard',
    question: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correctAnswer: '',
    solution: '',
  });
  const [mySolving, setMySolving] = useState(false);
  const [mySolveInfo, setMySolveInfo] = useState<any>(null);
  const [mySaving, setMySaving] = useState(false);
  const [mySaveMsg, setMySaveMsg] = useState('');
  const [docBusy, setDocBusy] = useState(false);
  const [docResult, setDocResult] = useState<{ ok: boolean; msg: string; items?: any[] } | null>(null);

  const handleDocFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocBusy(true);
    setDocResult(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await api.importDoc({
        filename: file.name,
        contentBase64: dataUrl,
        paper: myQ.paper,
        examYear: 2027,
        subject: myQ.subject || 'Uploaded Document',
        autoSolve: autoSolve,
        saveToDb: true,
      });
      setDocResult({
        ok: true,
        msg: `Parsed "${res.filename}" — extracted ${res.extractedCount} question(s), AI auto-solved ${res.autoSolvedCount} answer(s), saved to MongoDB!`,
        items: res.imported || [],
      });
      load();
    } catch (err: any) {
      setDocResult({ ok: false, msg: `Error: ${err.message}` });
    } finally {
      setDocBusy(false);
      e.target.value = '';
    }
  };

  const handleMyAiSolve = async () => {
    if (!myQ.question.trim()) return;
    setMySolving(true);
    setMySolveInfo(null);
    setMySaveMsg('');
    try {
      const opts = myQ.questionType === 'NAT' ? [] : [myQ.optA, myQ.optB, myQ.optC, myQ.optD].filter((s) => s.trim());
      const res = await api.aiSolve({
        question: myQ.question,
        options: opts,
        questionType: myQ.questionType,
        subject: myQ.subject,
      });
      setMySolveInfo(res);
      if (res.solved && res.correctAnswer !== undefined && res.correctAnswer !== '') {
        setMyQ((p) => ({
          ...p,
          correctAnswer: Array.isArray(res.correctAnswer) ? res.correctAnswer.join(' | ') : String(res.correctAnswer),
          solution: res.solution || p.solution,
        }));
      } else if (res.solution) {
        setMyQ((p) => ({ ...p, solution: res.solution }));
      }
    } catch (e: any) {
      setMySolveInfo({ solved: false, notes: e.message });
    } finally {
      setMySolving(false);
    }
  };

  const handleMySave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myQ.question.trim()) return;
    setMySaving(true);
    setMySaveMsg('');
    try {
      const opts = myQ.questionType === 'NAT' ? [] : [myQ.optA, myQ.optB, myQ.optC, myQ.optD].filter((s) => s.trim());
      let ans: any = myQ.correctAnswer.trim();
      if (myQ.questionType === 'MSQ') {
        ans = ans.split('|').map((x: string) => x.trim()).filter(Boolean);
      } else if (myQ.questionType === 'NAT' && ans !== '' && !Number.isNaN(Number(ans))) {
        ans = Number(ans);
      }
      const { question: created } = await api.createQuestion({
        paper: myQ.paper,
        examYear: 2027,
        subject: myQ.subject,
        topic: myQ.topic,
        questionType: myQ.questionType,
        marks: myQ.marks,
        difficulty: myQ.difficulty,
        source: mySolveInfo?.solved ? 'AI_GENERATED' : 'PYQ',
        examMode: 'GATE',
        syllabusVersion: 'GATE_2027',
        question: myQ.question,
        options: opts,
        correctAnswer: ans,
        solution: myQ.solution,
        validationStatus: ans === '' || mySolveInfo?.needsHumanReview ? 'PENDING' : 'APPROVED',
        attribution: mySolveInfo?.solved ? `User Uploaded (AI Solved: ${mySolveInfo.engine})` : 'User Uploaded Question',
        verification: mySolveInfo
          ? { verified: mySolveInfo.confidence === 'HIGH', engine: mySolveInfo.engine, computedAnswer: mySolveInfo.correctAnswer, notes: mySolveInfo.notes }
          : null,
      });
      setMySaveMsg(`Imported ${created.questionId} (${created.validationStatus}) into MongoDB!`);
      setMyQ((p) => ({ ...p, question: '', optA: '', optB: '', optC: '', optD: '', correctAnswer: '', solution: '' }));
      setMySolveInfo(null);
      load();
    } catch (e: any) {
      setMySaveMsg(`Error: ${e.message}`);
    } finally {
      setMySaving(false);
    }
  };

  const handleCsvFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const load = () => api.getAdminOverview().then(setOverview);
  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (questionId: string, validationStatus: 'APPROVED' | 'REJECTED') => {
    await api.updateQuestion(questionId, { validationStatus });
    load();
  };

  const deletePending = async (questionId: string) => {
    await api.deleteQuestion(questionId);
    load();
  };

  const resolveRep = async (reportId: string) => {
    await api.resolveReport(reportId, 'RESOLVED');
    load();
  };

  const handleCsvImport = async () => {
    try {
      const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const rows = lines.map((line) => {
        const parts = parseCsvLine(line);
        return {
          paper: parts[0] || 'DA',
          examYear: Number(parts[1]) || 2027,
          subject: parts[2] || 'General Aptitude',
          topic: parts[3] || 'General',
          questionType: parts[4] || 'MCQ',
          marks: Number(parts[5]) || 1,
          source: parts[6] || 'PYQ',
          question: parts[7] || line,
          options: parts[8] ? parts[8].split('|').map((s) => s.trim()).filter(Boolean) : [],
          correctAnswer: parts[9] || '',
          solution: parts[10] || '',
          syllabusVersion: 'GATE_2027',
        };
      });
      const res = await api.importCsv(rows, autoSolve);
      setImportMsg(`Imported ${res.importedCount} question(s) — AI auto-solved ${res.autoSolvedCount} answer(s)!`);
      load();
    } catch (e: any) {
      setImportMsg(`Error: ${e.message}`);
    }
  };

  if (!overview) {
    return (
      <AppShell pageTitle="Admin Panel">
        <div className="p-6 text-sm text-slate-500">Loading admin console...</div>
      </AppShell>
    );
  }

  return (
    <AppShell pageTitle="Admin Console & Question Bank Manager" pendingCount={overview.counts.pending}>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-blue-600" /> Admin Panel — Quality &amp; Syllabus Governance
        </h1>
        <p className="text-sm text-slate-500">
          Approve or reject AI-generated questions before they enter official mock pools, bulk import CSV questions, and resolve student reports.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
          <FileText className="w-8 h-8 text-blue-600" />
          <div>
            <div className="text-[11px] font-bold text-slate-500">Approved Pool</div>
            <div className="text-2xl font-extrabold">{overview.counts.approved}</div>
          </div>
        </div>
        <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-4 flex items-center gap-3">
          <Layers className="w-8 h-8 text-amber-600" />
          <div>
            <div className="text-[11px] font-bold text-amber-800">Pending AI Review</div>
            <div className="text-2xl font-extrabold text-amber-900 dark:text-amber-200">{overview.counts.pending}</div>
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
          <Flag className="w-8 h-8 text-red-500" />
          <div>
            <div className="text-[11px] font-bold text-slate-500">Open Error Reports</div>
            <div className="text-2xl font-extrabold">{overview.openReports.length}</div>
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
          <Users className="w-8 h-8 text-emerald-600" />
          <div>
            <div className="text-[11px] font-bold text-slate-500">Students / Attempts</div>
            <div className="text-2xl font-extrabold">{overview.counts.students} / {overview.counts.attempts}</div>
          </div>
        </div>
      </div>

      {/* Import My Own Question Section (Inline + AI Auto-Solve) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 p-5 shadow-sm mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Upload className="w-5 h-5 text-blue-600" /> Import My Own Question (with AI Auto-Solve)
            </h2>
            <p className="text-xs text-slate-500">
              Type or paste your own question below — leave the answer blank and click <strong>AI Auto-Solve</strong>, then save directly to MongoDB.
            </p>
          </div>
          <Link href="/upload" className="text-xs font-bold text-purple-600 hover:underline">
            Open Full Upload Page →
          </Link>
        </div>

        {/* Direct PDF / DOCX / DOC Upload Bar */}
        <div className="mb-4 p-4 rounded-xl border-2 border-dashed border-blue-400/80 bg-blue-50/40 dark:bg-blue-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold text-blue-900 dark:text-blue-200">
              Upload Question Paper as PDF, DOCX, or DOC
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Automatically extracts numbered questions (<code>Q.1</code>, <code>1.</code>), options <code>(A)-(D)</code>, fills missing answers with Python SymPy/AI, and saves directly into MongoDB.
            </div>
          </div>
          <label className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer shrink-0 shadow-sm transition ${docBusy ? 'opacity-60 pointer-events-none' : ''}`}>
            <Upload className={`w-4 h-4 ${docBusy ? 'animate-bounce' : ''}`} />
            {docBusy ? 'Extracting & AI Solving...' : 'Upload PDF / DOCX / DOC'}
            <input type="file" accept=".pdf,.docx,.doc,.txt" onChange={handleDocFileUpload} className="hidden" />
          </label>
        </div>

        {docResult && (
          <div className={`mb-4 p-3.5 rounded-xl border text-xs space-y-2 ${docResult.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-red-50 border-red-200 text-red-800'}`}>
            <div className="font-bold">{docResult.msg}</div>
            {docResult.items && docResult.items.length > 0 && (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pt-2 border-t border-emerald-200/70">
                {docResult.items.slice(0, 15).map((it: any) => (
                  <div key={it.questionId} className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-emerald-100 dark:border-slate-700">
                    <span className="truncate max-w-lg font-medium">{it.question}</span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                      Ans: {Array.isArray(it.correctAnswer) ? it.correctAnswer.join('|') : String(it.correctAnswer || 'PENDING')} · {it.validationStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleMySave} className="space-y-3.5">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <select
              value={myQ.paper}
              onChange={(e) => setMyQ({ ...myQ, paper: e.target.value as 'DA' | 'CS' })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            >
              <option value="DA">GATE DA</option>
              <option value="CS">GATE CS</option>
            </select>
            <input
              value={myQ.subject}
              onChange={(e) => setMyQ({ ...myQ, subject: e.target.value })}
              placeholder="Subject"
              className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
            <input
              value={myQ.topic}
              onChange={(e) => setMyQ({ ...myQ, topic: e.target.value })}
              placeholder="Topic"
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
            <select
              value={myQ.questionType}
              onChange={(e) => setMyQ({ ...myQ, questionType: e.target.value as any })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            >
              <option value="NAT">NAT</option>
              <option value="MCQ">MCQ</option>
              <option value="MSQ">MSQ</option>
            </select>
            <select
              value={myQ.marks}
              onChange={(e) => setMyQ({ ...myQ, marks: Number(e.target.value) as 1 | 2 })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
            >
              <option value={1}>1 Mark</option>
              <option value={2}>2 Marks</option>
            </select>
          </div>

          <textarea
            rows={2}
            value={myQ.question}
            onChange={(e) => setMyQ({ ...myQ, question: e.target.value })}
            placeholder="Paste your question here (e.g. Find the determinant of matrix [[3,2],[1,4]] or A cache has 92% hit rate, 2 ns hit time, and 50 ns miss penalty. Find AMAT.)"
            className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
          />

          {myQ.questionType !== 'NAT' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <input value={myQ.optA} onChange={(e) => setMyQ({ ...myQ, optA: e.target.value })} placeholder="Option A" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <input value={myQ.optB} onChange={(e) => setMyQ({ ...myQ, optB: e.target.value })} placeholder="Option B" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <input value={myQ.optC} onChange={(e) => setMyQ({ ...myQ, optC: e.target.value })} placeholder="Option C" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <input value={myQ.optD} onChange={(e) => setMyQ({ ...myQ, optD: e.target.value })} placeholder="Option D" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
            <input
              value={myQ.correctAnswer}
              onChange={(e) => setMyQ({ ...myQ, correctAnswer: e.target.value })}
              placeholder="Correct Answer (auto-filled by AI or enter manually)"
              className="px-3 py-2.5 rounded-xl border border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs font-mono font-bold"
            />
            <input
              value={myQ.solution}
              onChange={(e) => setMyQ({ ...myQ, solution: e.target.value })}
              placeholder="Solution / Explanation (auto-filled by AI)"
              className="md:col-span-2 px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>

          {mySolveInfo && (
            <div className={`p-2.5 rounded-lg text-xs border ${mySolveInfo.solved ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200' : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200'}`}>
              <strong>{mySolveInfo.solved ? `AI Solved (${mySolveInfo.engine} · ${mySolveInfo.confidence})` : 'Manual Answer Needed'}:</strong> {mySolveInfo.notes}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleMyAiSolve}
              disabled={mySolving || !myQ.question.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              <Sparkles className={`w-3.5 h-3.5 ${mySolving ? 'animate-spin' : ''}`} />
              {mySolving ? 'Solving...' : 'AI Auto-Solve & Fill Answer'}
            </button>
            <button
              type="submit"
              disabled={mySaving || !myQ.question.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
            >
              <Upload className="w-3.5 h-3.5" />
              {mySaving ? 'Saving...' : 'Import Question to MongoDB'}
            </button>
            {mySaveMsg && <span className="text-xs font-bold text-emerald-600">{mySaveMsg}</span>}
          </div>
        </form>
      </div>

      {/* Pending AI Approval Queue */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm mb-6">
        <h2 className="font-bold text-base mb-4">AI-Generated Pending Approval Queue ({overview.pendingQuestions.length})</h2>
        {overview.pendingQuestions.length === 0 ? (
          <div className="p-6 text-center text-sm text-emerald-600 font-semibold">
            <CheckCircle2 className="w-7 h-7 mx-auto mb-1" /> Queue is clear! All AI questions reviewed.
          </div>
        ) : (
          <div className="space-y-4">
            {overview.pendingQuestions.map((q: any) => (
              <div key={q.questionId} className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 dark:bg-amber-950/20 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="font-mono px-2 py-0.5 rounded bg-white dark:bg-slate-800 border">{q.questionId}</span>
                    <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700">{q.questionType} · {q.marks}M</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">{q.syllabusVersion}</span>
                    <span className="text-slate-600">{q.paper} · {q.subject} · {q.topic}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => updateStatus(q.questionId, 'APPROVED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      onClick={() => updateStatus(q.questionId, 'REJECTED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                    <button
                      onClick={() => deletePending(q.questionId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <MathText text={q.question} className="text-sm" />
                <div className="text-xs text-slate-600 flex flex-wrap gap-4">
                  <span><strong>Key:</strong> {Array.isArray(q.correctAnswer) ? q.correctAnswer.join(' | ') : String(q.correctAnswer)}</span>
                  {q.verification?.notes && <span className="text-emerald-700"><strong>SymPy:</strong> {q.verification.notes}</span>}
                  {q.similarity && <span><strong>Similarity:</strong> {(q.similarity.maxSimilarity * 100).toFixed(1)}%</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bulk CSV Import + Open Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-sm flex items-center gap-2">
              <Upload className="w-4 h-4 text-blue-600" /> Bulk CSV Question Importer
            </div>
            <Link href="/upload" className="text-[11px] font-bold text-purple-600 hover:underline inline-flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Full Upload + AI Solver →
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-blue-400 bg-blue-50/40 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300 text-[11px] font-bold cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Choose .csv / .txt file
              <input type="file" accept=".csv,.txt" onChange={handleCsvFilePick} className="hidden" />
            </label>
            <label className="flex items-center gap-2 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
              <input type="checkbox" checked={autoSolve} onChange={(e) => setAutoSolve(e.target.checked)} className="accent-purple-600" />
              Auto-solve blank answers with Python SymPy &amp; AI
            </label>
          </div>
          <p className="text-[11px] text-slate-500">
            Format: <code>paper,year,subject,topic,type,marks,source,&quot;question&quot;,&quot;optA|optB|...&quot;,answer,&quot;solution&quot;</code>
          </p>
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
          />
          <button
            onClick={handleCsvImport}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            Import Questions
          </button>
          {importMsg && <div className="text-xs font-semibold text-emerald-700">{importMsg}</div>}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
          <div className="font-bold text-sm flex items-center gap-2">
            <Flag className="w-4 h-4 text-red-500" /> Reported Question Feedback ({overview.openReports.length})
          </div>
          {overview.openReports.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No open error reports.</p>
          ) : (
            overview.openReports.map((rep: any) => (
              <div key={rep.reportId} className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono font-bold text-slate-700 dark:text-slate-200">{rep.questionId}</div>
                  <div className="text-slate-600 dark:text-slate-400 mt-0.5">{rep.reason}</div>
                </div>
                <button
                  onClick={() => resolveRep(rep.reportId)}
                  className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold text-[11px] shrink-0"
                >
                  Resolve
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
