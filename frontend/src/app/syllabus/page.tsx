'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { SyllabusDoc } from '@/lib/types';
import { ExternalLink, Layers, CheckCircle2, AlertCircle, GitCompare } from 'lucide-react';

export default function SyllabusPage() {
  const [paper, setPaper] = useState<'DA' | 'CS'>('DA');
  const [version, setVersion] = useState('GATE_2027');
  const [syllabi, setSyllabi] = useState<SyllabusDoc[]>([]);

  useEffect(() => {
    api.getSyllabus({ paper }).then((res) => setSyllabi(res.syllabi || []));
  }, [paper]);

  const activeSyl = syllabi.find((s) => s.syllabusVersion === version) || syllabi[0];
  const syl2027 = syllabi.find((s) => s.syllabusVersion === 'GATE_2027');

  return (
    <AppShell pageTitle="Year-wise Official Syllabus (GATE 2027 vs 2026)">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600" /> Year-wise GATE Syllabus Manager
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Syllabi are strictly versioned by exam year. <strong>GATE 2027</strong> is the default active version — GATE 2026 is archived for historical PYQ mapping only.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select value={paper} onChange={(e) => setPaper(e.target.value as 'DA' | 'CS')} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold">
            <option value="DA">GATE DA</option>
            <option value="CS">GATE CS</option>
          </select>
          <select value={version} onChange={(e) => setVersion(e.target.value)} className="px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 text-sm font-bold">
            <option value="GATE_2027">GATE 2027 (Default Active)</option>
            <option value="GATE_2026">GATE 2026 (Archived)</option>
          </select>
        </div>
      </div>

      {/* Revision Diff Card */}
      {syl2027?.diffSummary && syl2027.diffSummary.length > 0 && (
        <div className="rounded-2xl bg-gradient-to-r from-blue-50 to-emerald-50 dark:from-blue-950/40 dark:to-emerald-950/30 border border-blue-200 dark:border-blue-900 p-5 mb-6">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
              <GitCompare className="w-4 h-4 text-blue-600" />
              What changed from GATE 2026 → GATE 2027 ({paper})?
            </div>
            <a
              href={syl2027.officialUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
            >
              Official IIT Madras Portal <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {syl2027.diffSummary.map((d, i) => (
              <div key={i} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800 dark:text-slate-100">{d.section}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    d.changeType === 'TRIMMED'
                      ? 'bg-amber-100 text-amber-800'
                      : d.changeType === 'UPDATED' || d.changeType === 'CLARIFIED'
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {d.changeType}
                  </span>
                </div>
                <p className="text-slate-500">{d.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sections Grid */}
      {activeSyl && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 text-xs">
            <span className={`px-3 py-1 rounded-full font-bold inline-flex items-center gap-1.5 ${
              activeSyl.isDefault ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
            }`}>
              {activeSyl.isDefault ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {activeSyl.syllabusVersion} · {activeSyl.isDefault ? 'DEFAULT ACTIVE' : 'ARCHIVED'}
            </span>
            <span className="text-slate-500">Organised by {activeSyl.organizingInstitute}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeSyl.sections.map((sec) => (
              <div key={sec.code} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="text-[11px] font-mono font-bold text-blue-600">{sec.code}</span>
                    <h3 className="font-bold text-slate-900 dark:text-white">{sec.subject}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">{sec.weightageMarks} Marks</div>
                    <div className="text-[10px] text-slate-500">{sec.pyqTarget} PYQ + {sec.aiTarget} AI target</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {sec.topics.map((t) => (
                    <span key={t} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
