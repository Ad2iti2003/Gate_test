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

  const load = () => api.getAdminOverview().then(setOverview);
  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (questionId: string, validationStatus: 'APPROVED' | 'REJECTED') => {
    await api.updateQuestion(questionId, { validationStatus });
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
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
          <label className="flex items-center gap-2 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
            <input type="checkbox" checked={autoSolve} onChange={(e) => setAutoSolve(e.target.checked)} className="accent-purple-600" />
            Auto-solve blank answers with Python SymPy &amp; AI
          </label>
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
