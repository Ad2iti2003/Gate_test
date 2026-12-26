'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { SyllabusDoc } from '@/lib/types';
import { Sliders, Play, Sparkles, CheckSquare, Square, Info } from 'lucide-react';

const DA_BLUEPRINT_TABLE = [
  { topic: 'Probability & Statistics', pyq: 8, ai: 3, total: 11 },
  { topic: 'Linear Algebra', pyq: 7, ai: 3, total: 10 },
  { topic: 'Calculus & Optimization', pyq: 5, ai: 2, total: 7 },
  { topic: 'Programming & DSA', pyq: 7, ai: 3, total: 10 },
  { topic: 'DBMS & Warehousing', pyq: 5, ai: 2, total: 7 },
  { topic: 'Machine Learning', pyq: 8, ai: 4, total: 12 },
  { topic: 'Artificial Intelligence', pyq: 5, ai: 3, total: 8 },
];

export default function CustomTestPage() {
  const router = useRouter();
  const [paper, setPaper] = useState<'DA' | 'CS'>('DA');
  const [syllabusVersion, setSyllabusVersion] = useState('GATE_2027');
  const [mode, setMode] = useState<'GATE' | 'ISRO' | 'PSU' | 'RAILWAY' | 'COMBINED'>('GATE');
  const [blueprintType, setBlueprintType] = useState<'FULL_70_30' | 'SUBJECT' | 'ADAPTIVE'>('FULL_70_30');
  const [totalQuestions, setTotalQuestions] = useState(65);
  const [pyqRatio, setPyqRatio] = useState(70);
  const [durationMinutes, setDurationMinutes] = useState(180);
  const [difficulty, setDifficulty] = useState('ALL');
  const [title, setTitle] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [syllabus, setSyllabus] = useState<SyllabusDoc | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getSyllabus({ paper, version: syllabusVersion }).then((res) => {
      setSyllabus(res.syllabi?.[0] || null);
      setSelectedSubjects([]);
    });
  }, [paper, syllabusVersion]);

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { mockTest } = await api.generateMockTest({
        title: title.trim() || undefined,
        paper,
        syllabusVersion,
        mode,
        blueprintType,
        totalQuestions,
        pyqRatio: pyqRatio / 100,
        durationMinutes,
        difficulty,
        subjects: selectedSubjects,
      });
      const { attempt } = await api.startAttempt({ testId: mockTest.testId });
      router.push(`/exam/${attempt.attemptId}`);
    } catch (err: any) {
      alert(err.message);
      setBusy(false);
    }
  };

  return (
    <AppShell pageTitle="70:30 Custom Mock Test Builder">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Sliders className="w-6 h-6 text-blue-600" /> 70:30 Automatic Mock Test Generator
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate custom full-length, subject-wise, or adaptive tests strictly aligned with your selected syllabus version (default: GATE 2027).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <form onSubmit={handleGenerate} className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Test Title (optional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`e.g. GATE ${syllabusVersion.replace('GATE_', '')} ${paper} Weekend Mock`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Target Paper</label>
              <select
                value={paper}
                onChange={(e) => setPaper(e.target.value as 'DA' | 'CS')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
              >
                <option value="DA">GATE DA (Data Science & AI)</option>
                <option value="CS">GATE CS (Computer Science)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Syllabus Version</label>
              <select
                value={syllabusVersion}
                onChange={(e) => setSyllabusVersion(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-emerald-400 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/30 text-sm font-semibold"
              >
                <option value="GATE_2027">GATE 2027 (Default Revised)</option>
                <option value="GATE_2026">GATE 2026 (Archived)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Exam Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
              >
                <option value="GATE">GATE Mode (Strict Syllabus)</option>
                <option value="COMBINED">Combined Practice</option>
                <option value="ISRO">ISRO Mode</option>
                <option value="PSU">PSU Mode</option>
                <option value="RAILWAY">Railway Mode</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Strategy</label>
              <select
                value={blueprintType}
                onChange={(e) => setBlueprintType(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="FULL_70_30">Balanced 70:30 Mix</option>
                <option value="ADAPTIVE">Adaptive (Weak-Topic Focus)</option>
                <option value="SUBJECT">Subject Drill</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Question Count</label>
              <input
                type="number"
                min={2}
                max={65}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Timer (minutes)</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value={180}>180 min (Official 3-hr GATE)</option>
                <option value={90}>90 min (Half Mock)</option>
                <option value={45}>45 min (Speed Drill)</option>
                <option value={20}>20 min (Daily Quiz)</option>
              </select>
            </div>
          </div>

          {mode === 'GATE' && (
            <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900">
              <div className="flex items-center justify-between text-xs font-bold mb-2">
                <span className="text-blue-700 dark:text-blue-300">PYQ Share: {pyqRatio}%</span>
                <span className="text-purple-700 dark:text-purple-300">AI New Share: {100 - pyqRatio}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={pyqRatio}
                onChange={(e) => setPyqRatio(Number(e.target.value))}
                className="w-full accent-blue-600"
              />
              <div className="h-2.5 rounded-full overflow-hidden flex mt-2">
                <div className="bg-blue-600" style={{ width: `${pyqRatio}%` }} />
                <div className="bg-purple-500" style={{ width: `${100 - pyqRatio}%` }} />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Difficulty Filter</label>
            <div className="flex flex-wrap gap-2">
              {['ALL', 'Easy', 'Medium', 'Hard'].map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => setDifficulty(d)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    difficulty === d
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                      : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Subject Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Include Subjects ({selectedSubjects.length === 0 ? 'All Sections' : `${selectedSubjects.length} selected`})
              </label>
              {selectedSubjects.length > 0 && (
                <button type="button" onClick={() => setSelectedSubjects([])} className="text-[11px] font-semibold text-blue-600">
                  Clear filter
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(syllabus?.sections || []).map((sec) => {
                const checked = selectedSubjects.includes(sec.subject);
                return (
                  <button
                    type="button"
                    key={sec.code}
                    onClick={() => toggleSubject(sec.subject)}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left text-xs transition ${
                      checked
                        ? 'bg-blue-50 border-blue-400 text-blue-800 dark:bg-blue-950/50 dark:text-blue-200 font-semibold'
                        : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {checked ? <CheckSquare className="w-4 h-4 text-blue-600 shrink-0" /> : <Square className="w-4 h-4 text-slate-400 shrink-0" />}
                    <span className="truncate">{sec.subject}</span>
                    <span className="ml-auto text-[10px] text-slate-400">{sec.weightageMarks}M</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition"
          >
            {busy ? <Sparkles className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {busy ? 'Assembling Test & Opening CBT...' : 'Generate & Launch Test'}
          </button>
        </form>

        {/* Official GATE DA 70:30 Reference Blueprint */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm h-fit">
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm mb-1">
            <Info className="w-4 h-4 text-blue-600" />
            GATE DA 70:30 Full Blueprint
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Target core allocation across all 7 GATE DA domains (45 PYQ + 20 AI = 65).
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                  <th className="text-left py-2 font-semibold">Topic</th>
                  <th className="text-center py-2 font-semibold">PYQ</th>
                  <th className="text-center py-2 font-semibold">AI</th>
                  <th className="text-center py-2 font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {DA_BLUEPRINT_TABLE.map((row) => (
                  <tr key={row.topic} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 font-medium text-slate-700 dark:text-slate-200">{row.topic}</td>
                    <td className="text-center py-2 text-blue-600 font-bold">{row.pyq}</td>
                    <td className="text-center py-2 text-purple-600 font-bold">{row.ai}</td>
                    <td className="text-center py-2 font-bold">{row.total}</td>
                  </tr>
                ))}
                <tr className="bg-blue-50/70 dark:bg-blue-950/40 font-extrabold">
                  <td className="py-2 px-1">Total</td>
                  <td className="text-center py-2 text-blue-700 dark:text-blue-300">45</td>
                  <td className="text-center py-2 text-purple-700 dark:text-purple-300">20</td>
                  <td className="text-center py-2">65</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
            Note: Official IIT Madras GATE 2027 CBT format allocates 10 General Aptitude (15M) + 55 Core (85M) = 65 Qs / 100 Marks in 180 minutes.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
