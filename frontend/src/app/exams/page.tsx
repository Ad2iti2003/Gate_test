'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { MockTest } from '@/lib/types';
import {
  Clock,
  HelpCircle,
  TrendingUp,
  Languages,
  Calendar,
  Star,
  Download,
  ChevronRight,
  ShieldAlert,
  Sparkles,
  Share2,
  Users,
  ExternalLink,
  BookOpen,
} from 'lucide-react';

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
  const [tests, setTests] = useState<any[]>([]);
  const [mode, setMode] = useState('ALL');
  const [paper, setPaper] = useState('ALL');
  const [pyqYear, setPyqYear] = useState('ALL');
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    api.getMockTests({ mode, paper }).then((res) => setTests(res.mockTests || []));
  }, [mode, paper]);

  const mockSeries = useMemo(() => tests.filter((t) => !t.isOfficialPyq && !t.isChapterTest && !t.isSectionalTest), [tests]);
  const sectionalTests = useMemo(() => tests.filter((t) => t.isSectionalTest), [tests]);
  const chapterTests = useMemo(() => tests.filter((t) => t.isChapterTest), [tests]);
  const officialPyqs = useMemo(
    () =>
      tests
        .filter((t) => t.isOfficialPyq)
        .filter((t) => pyqYear === 'ALL' || String(t.examYear) === pyqYear),
    [tests, pyqYear]
  );

  const availableYears = useMemo(() => {
    const yrs = [...new Set(tests.filter((t) => t.isOfficialPyq).map((t) => t.examYear))];
    return yrs.sort((a, b) => b - a);
  }, [tests]);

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

  const downloadPdfPrintView = async (t: MockTest) => {
    setDownloadingId(t.testId);
    try {
      const res = await api.getQuestions({ paper: t.paper, validationStatus: 'APPROVED' });
      const byId = new Map((res.questions || []).map((q: any) => [q.questionId, q]));
      const qs = (t.questionIds || []).map((id) => byId.get(id)).filter(Boolean);
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${t.title}</title>
        <style>body{font-family:Arial,sans-serif;padding:32px;color:#0f172a;line-height:1.5}
        h1{margin:0 0 6px;font-size:20px}.meta{color:#475569;font-size:13px;margin-bottom:20px;border-bottom:2px solid #e2e8f0;padding-bottom:12px}
        .q{margin-bottom:16px;page-break-inside:avoid}.qh{font-weight:bold;font-size:13px;color:#1e40af;margin-bottom:4px}
        ul{margin:6px 0 0 18px;padding:0;font-size:13px}</style></head><body>
        <h1>${t.title}</h1>
        <div class="meta">${t.durationMinutes} Minutes · ${t.totalQuestions} Questions · ${t.totalMarks} Marks · English · Syllabus: ${t.syllabusVersion}</div>
        ${qs.map((q: any, i: number) => `<div class="q"><div class="qh">Q.${i + 1} [${q.questionType} · ${q.marks}M · ${q.subject}]</div><div>${String(q.question).replace(/\n/g, '<br/>')}</div>${q.options?.length ? `<ul>${q.options.map((o: string) => `<li>${o}</li>`).join('')}</ul>` : '<div style="font-size:12px;color:#64748b;margin-top:4px;">[Numerical Answer Type — Enter numeric value]</div>'}</div>`).join('')}
        <script>window.onload=function(){window.print();}</script></body></html>`;
      const win = window.open('', '_blank', 'width=900,height=700');
      if (win) {
        win.document.write(html);
        win.document.close();
      }
    } finally {
      setDownloadingId(null);
    }
  };

  const shareTest = (t: MockTest) => {
    const msg = `${t.title} — ${t.durationMinutes} Min | ${t.totalQuestions} Qs | ${t.totalMarks} Marks`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    alert(`Copied test info:\n${msg}`);
  };

  return (
    <AppShell pageTitle="Mock Tests & Previous Year Papers (2017–2026)">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Mock Tests &amp; Official PYQ Archive</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Full-length tests follow <strong>180 Minutes · 65 Questions · 100 Marks · English</strong> across GATE 2027 mocks and 2017–2026 Shift 1 &amp; Shift 2 PYQ papers.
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
          <option value="ALL">All Papers (DA &amp; CS)</option>
          <option value="CS">GATE CS</option>
          <option value="DA">GATE DA</option>
        </select>
      </div>

      {/* ===== SECTIONAL TESTS (75 Minutes · 25 Questions · 38 Marks · English) ===== */}
      {(mode === 'ALL' || mode === 'GATE') && sectionalTests.length > 0 && (
        <section className="mb-10">
          <div className="mb-3">
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Sectional Test (75 Minutes · 25 Questions · 38 Marks)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Each sectional test has <strong>12 × 1-mark + 13 × 2-mark = 38 Marks</strong> · English · ~70% PYQ-inspired + ~30% AI verified.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {sectionalTests.map((t: any) => (
              <div
                key={t.testId}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="px-5 py-1.5 bg-indigo-600 text-white text-[10px] font-extrabold tracking-widest uppercase flex items-center justify-between">
                  <span>Sectional Test</span>
                  <span>GATE {t.paper}</span>
                </div>
                <div className="p-5 pb-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-[17px] leading-snug">
                      {t.title}
                    </h3>
                    <button
                      onClick={() => shareTest(t)}
                      title="Copy sectional test info"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100/90 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {t.difficulty || 'Intermediate'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      GATE {t.paper}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-3">
                    Prepared by:{' '}
                    <a
                      href={t.referenceUrl || 'https://gateoverflow.in/'}
                      target="_blank"
                      rel="noreferrer"
                      className="text-orange-600 dark:text-orange-400 font-semibold underline underline-offset-2 inline-flex items-center gap-1"
                    >
                      {t.preparedBy || 'GATEPulse Subject Team'} <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Exact uploaded Sectional Test grey band */}
                <div className="bg-slate-100/90 dark:bg-slate-800/70 px-5 py-3.5 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs font-medium text-slate-700 dark:text-slate-200 border-y border-slate-200/70 dark:border-slate-700/70">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.durationMinutes}</strong> Minutes</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.totalQuestions}</strong> Questions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.totalMarks}</strong> Marks</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Languages className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{t.language || 'English'}</span>
                  </div>
                </div>

                <div className="p-5 pt-4 mt-auto flex items-center gap-3">
                  <button
                    onClick={() => downloadPdfPrintView(t)}
                    disabled={downloadingId === t.testId}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border-2 border-blue-500 text-blue-600 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-bold transition shrink-0"
                  >
                    {downloadingId === t.testId ? '...' : 'PDF'} <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => startTest(t.testId)}
                    disabled={launchingId === t.testId}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-sm transition"
                  >
                    {launchingId === t.testId ? 'Starting...' : 'Take Test'}
                    <ChevronRight className="w-4 h-4 rounded-full border border-white/80 p-0.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===== CHAPTER TESTS (30 Minutes · 10 Questions · 16 Marks · English) ===== */}
      {(mode === 'ALL' || mode === 'GATE') && chapterTests.length > 0 && (
        <section className="mb-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Chapter Test (30 Minutes · 10 Questions · 16 Marks)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Each chapter test has <strong>4 × 1-mark + 6 × 2-mark = 16 Marks</strong> · Original verified problems organized by{' '}
                <a href="https://gateoverflow.in/" target="_blank" rel="noreferrer" className="text-orange-600 font-semibold underline underline-offset-2">
                  GATE Overflow
                </a>{' '}
                topic taxonomy.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {chapterTests.map((t: any) => (
              <div
                key={t.testId}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="px-5 py-1.5 bg-teal-600 text-white text-[10px] font-extrabold tracking-widest uppercase flex items-center justify-between">
                  <span>Chapter Test</span>
                  <span>GATE {t.paper}</span>
                </div>
                <div className="p-5 pb-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-[17px] leading-snug">
                      {t.title}
                    </h3>
                    <button
                      onClick={() => shareTest(t)}
                      title="Copy chapter test info"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100/90 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {t.difficulty || 'Intermediate'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      GATE {t.paper}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-3">
                    Topic reference:{' '}
                    <a
                      href={t.referenceUrl || 'https://gateoverflow.in/'}
                      target="_blank"
                      rel="noreferrer"
                      className="text-orange-600 dark:text-orange-400 font-semibold underline underline-offset-2 inline-flex items-center gap-1"
                    >
                      GATE Overflow <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Exact uploaded Chapter Test grey band */}
                <div className="bg-slate-100/90 dark:bg-slate-800/70 px-5 py-3.5 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs font-medium text-slate-700 dark:text-slate-200 border-y border-slate-200/70 dark:border-slate-700/70">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.durationMinutes}</strong> Minutes</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.totalQuestions}</strong> Questions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.totalMarks}</strong> Marks</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.attemptsCount ?? 10}</strong> Attempts</span>
                  </div>
                  <div className="flex items-center gap-2 col-span-2">
                    <Languages className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{t.language || 'English'} · 4×1M + 6×2M</span>
                  </div>
                </div>

                <div className="p-5 pt-4 mt-auto flex items-center gap-3">
                  <button
                    onClick={() => downloadPdfPrintView(t)}
                    disabled={downloadingId === t.testId}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border-2 border-blue-500 text-blue-600 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-bold transition shrink-0"
                  >
                    {downloadingId === t.testId ? '...' : 'PDF'} <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => startTest(t.testId)}
                    disabled={launchingId === t.testId}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-sm transition"
                  >
                    {launchingId === t.testId ? 'Starting...' : 'Take Test'}
                    <ChevronRight className="w-4 h-4 rounded-full border border-white/80 p-0.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===== PREVIOUS YEAR PAPERS (2017–2026 Shift 1 & Shift 2) ===== */}
      {(mode === 'ALL' || mode === 'GATE') && (
        <section className="mb-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-orange-600" />
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Previous Year Paper (2017–2026 Official Shift 1 &amp; Shift 2)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">Year:</span>
              <select
                value={pyqYear}
                onChange={(e) => setPyqYear(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="ALL">All Years (2017–2026)</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>{y}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mb-4 p-3.5 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
            <span>
              <strong>Official Sources Linked Directly:</strong> Each card&apos;s <strong>Official PDF</strong> button opens the organizing IIT/IISc portal (IIT Guwahati 2026, IIT Roorkee 2025, IISc 2024, IIT Kanpur 2023, IIT Kharagpur 2022, IIT Bombay 2021, IIT Delhi 2020, IIT Madras 2019). Launch <strong>Take Test</strong> immediately for a full 180-min / 65Q / 100M CBT practice simulation — and use <code>ai_service/pdf_importer.py</code> whenever you download a verbatim master PDF to import exact question text locally.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {officialPyqs.map((t: any) => (
              <div
                key={t.testId}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="px-5 py-1.5 bg-orange-600 text-white text-[10px] font-extrabold tracking-widest uppercase flex items-center justify-between">
                  <span>Official PYQ Paper · {t.examYear}</span>
                  <span>{t.officialCode}</span>
                </div>
                <div className="p-5 pb-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-lg leading-snug">
                      {t.title}
                    </h3>
                    <button
                      onClick={() => shareTest(t)}
                      title="Copy paper info"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-2.5">
                    Prepared by:{' '}
                    <a
                      href={t.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-orange-600 dark:text-orange-400 font-semibold underline underline-offset-2 inline-flex items-center gap-1"
                    >
                      {t.organizingInstitute} Archive <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                {/* Exact uploaded PYQ card grey band */}
                <div className="bg-slate-100/90 dark:bg-slate-800/70 px-5 py-3.5 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs font-medium text-slate-700 dark:text-slate-200 border-y border-slate-200/70 dark:border-slate-700/70">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.durationMinutes}</strong> Minutes</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.totalQuestions}</strong> Questions</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.totalMarks}</strong> Marks</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-slate-500 shrink-0" />
                    <span><strong>{t.attemptsCount ?? 25}</strong> Attempts</span>
                  </div>
                  <div className="flex items-center gap-2 col-span-2">
                    <Languages className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{t.language || 'English'} · <span className="text-slate-500 font-semibold">{t.officialCode} ({t.shift})</span></span>
                  </div>
                </div>

                <div className="p-5 pt-4 mt-auto flex items-center gap-3">
                  <a
                    href={t.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border-2 border-blue-500 text-blue-600 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-bold transition shrink-0"
                    title={`Open official ${t.organizingInstitute} download portal`}
                  >
                    PDF <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    onClick={() => startTest(t.testId)}
                    disabled={launchingId === t.testId}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-sm transition"
                  >
                    {launchingId === t.testId ? 'Starting...' : 'Take Test'}
                    <ChevronRight className="w-4 h-4 rounded-full border border-white/80 p-0.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===== 70:30 MOCK TESTS & RECRUITMENT MODES ===== */}
      <section>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mb-4">
          GATE 2027 Full Mocks (70:30) &amp; Recruitment Practice Modes
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {mockSeries.map((t: any) => {
            const pyqPct = Math.round((t.pyqRatio || 0) * 100);
            const aiPct = Math.round((t.aiRatio || 0) * 100);
            const isGate = t.mode === 'GATE';
            const dateLabel = t.createdAt
              ? new Date(t.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
              : 'Dec 26, 2026';
            return (
              <div
                key={t.testId}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col"
              >
                <div
                  className={`px-5 py-1.5 text-white text-[10px] font-extrabold tracking-widest uppercase flex items-center justify-between ${
                    t.blueprintType === 'FULL_70_30'
                      ? 'bg-blue-700'
                      : t.mode === 'ISRO'
                      ? 'bg-violet-700'
                      : t.mode === 'PSU'
                      ? 'bg-emerald-700'
                      : t.mode === 'RAILWAY'
                      ? 'bg-amber-600'
                      : 'bg-slate-700'
                  }`}
                >
                  <span>
                    {t.blueprintType === 'FULL_70_30'
                      ? 'Full Length Mock · 70:30'
                      : t.mode !== 'GATE'
                      ? `${t.mode} Practice Test`
                      : 'Topic Drill'}
                  </span>
                  <span>{t.paper} · {t.syllabusVersion?.replace('_', ' ')}</span>
                </div>
                <div className="p-5 pb-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-lg leading-snug">
                      {t.title}
                    </h3>
                    <button
                      onClick={() => shareTest(t)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-slate-700 dark:text-slate-300 text-xs font-medium">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" /> {dateLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100/90 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {t.difficulty || 'Intermediate'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 mt-3">
                    Prepared by:{' '}
                    <span className="text-orange-600 dark:text-orange-400 font-semibold underline underline-offset-2">
                      {t.preparedBy || 'GATEPulse Team & SymPy Engine'}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-100/90 dark:bg-slate-800/70 px-5 py-3.5 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs font-medium text-slate-700 dark:text-slate-200 border-y border-slate-200/70 dark:border-slate-700/70">
                  <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-500" /><span><strong>{t.durationMinutes}</strong> Minutes</span></div>
                  <div className="flex items-center gap-2"><HelpCircle className="w-4 h-4 text-slate-500" /><span><strong>{t.totalQuestions}</strong> Questions</span></div>
                  <div className="flex items-center gap-2"><TrendingUp className="w-4 h-4 text-slate-500" /><span><strong>{t.totalMarks}</strong> Marks</span></div>
                  <div className="flex items-center gap-2"><Languages className="w-4 h-4 text-slate-500" /><span>{t.language || 'English'}</span></div>
                </div>

                <div className="px-5 pt-3.5">
                  {isGate ? (
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold mb-1">
                        <span className="text-blue-700 dark:text-blue-300">PYQ: {t.composition?.pyqCount ?? 0} ({pyqPct}%)</span>
                        <span className="text-purple-700 dark:text-purple-300">AI New: {t.composition?.aiCount ?? 0} ({aiPct}%)</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
                        <div className="bg-blue-600 h-full" style={{ width: `${pyqPct}%` }} />
                        <div className="bg-purple-500 h-full" style={{ width: `${aiPct}%` }} />
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] font-semibold text-slate-500 bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg">
                      {t.mode} Recruitment Pool · {t.composition?.externalCount ?? t.totalQuestions} questions
                    </div>
                  )}
                </div>

                <div className="p-5 pt-4 mt-auto flex items-center gap-3">
                  <button
                    onClick={() => downloadPdfPrintView(t)}
                    disabled={downloadingId === t.testId}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full border-2 border-blue-500 text-blue-600 dark:text-blue-300 hover:bg-blue-50 text-xs font-bold transition shrink-0"
                  >
                    {downloadingId === t.testId ? '...' : 'PDF'} <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => startTest(t.testId)}
                    disabled={launchingId === t.testId}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-full bg-orange-600 hover:bg-orange-700 text-white text-sm font-bold shadow-sm transition"
                  >
                    {launchingId === t.testId ? 'Starting...' : 'Take Test'}
                    <ChevronRight className="w-4 h-4 rounded-full border border-white/80 p-0.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
