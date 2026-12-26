'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import MathText from '@/components/MathText';
import VirtualCalculator from '@/components/VirtualCalculator';
import NatKeypad from '@/components/NatKeypad';
import { api, formatClock } from '@/lib/api';
import { AttemptDoc, ExamResponse, PaletteStatus, Question } from '@/lib/types';
import {
  Calculator,
  FileText,
  Info,
  Maximize2,
  Minimize2,
  CheckCircle2,
  User,
  X,
  AlertTriangle,
} from 'lucide-react';

function isAttempted(ans: any): boolean {
  if (ans === null || ans === undefined) return false;
  if (Array.isArray(ans)) return ans.length > 0;
  return String(ans).trim() !== '';
}

export default function ExamCbtPage() {
  const params = useParams();
  const router = useRouter();
  const attemptId = String(params.attemptId);

  const [attempt, setAttempt] = useState<AttemptDoc | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [responses, setResponses] = useState<Record<string, ExamResponse>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(10800);
  const [loading, setLoading] = useState(true);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [showCalc, setShowCalc] = useState(false);
  const [showPaper, setShowPaper] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeSection, setActiveSection] = useState<'ALL' | 'GA' | 'CORE'>('ALL');
  const [candidateName, setCandidateName] = useState('Student');
  const qStartRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    api.getMe().then((res) => {
      if (res.user?.name) setCandidateName(res.user.name);
    }).catch(() => {});
  }, []);

  // Load attempt
  useEffect(() => {
    api
      .getAttempt(attemptId)
      .then((res) => {
        if (res.attempt.status !== 'IN_PROGRESS') {
          router.replace(`/results/${attemptId}`);
          return;
        }
        setAttempt(res.attempt);
        setQuestions(res.questions || []);
        setResponses(res.attempt.responses || {});
        setRemainingSec(res.attempt.remainingSeconds ?? (res.attempt.durationMinutes || 180) * 60);
        const startIdx = Math.max(
          0,
          (res.questions || []).findIndex((q: Question) => q.questionId === res.attempt.activeQuestionId)
        );
        setCurrentIdx(startIdx);
      })
      .catch((e) => {
        alert(e.message);
        router.push('/exams');
      })
      .finally(() => setLoading(false));
  }, [attemptId, router]);

  const currentQuestion = questions[currentIdx] || null;

  const commitSubmit = useCallback(
    async (auto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        await api.submitAttempt(attemptId, {
          responses,
          remainingSeconds: remainingSec,
          autoSubmitted: auto,
        });
        router.push(`/results/${attemptId}`);
      } catch (e: any) {
        submittedRef.current = false;
        setSubmitting(false);
        alert(e.message);
      }
    },
    [attemptId, remainingSec, responses, router]
  );

  // 1-second countdown timer + auto-submit at 00:00:00
  useEffect(() => {
    if (!attempt || loading) return;
    const timer = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          commitSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [attempt, loading, commitSubmit]);

  // Periodic timer sync to backend
  useEffect(() => {
    if (!attempt || loading) return;
    const sync = setInterval(() => {
      api.saveAttempt(attemptId, { remainingSeconds: remainingSec }).catch(() => {});
    }, 15000);
    return () => clearInterval(sync);
  }, [attempt, attemptId, loading, remainingSec]);

  const persistResponse = useCallback(
    async (qid: string, nextAnswer: string | string[] | null, nextStatus: PaletteStatus, nextActiveQid?: string) => {
      const spentDelta = Math.max(0, Math.round((Date.now() - qStartRef.current) / 1000));
      qStartRef.current = Date.now();
      const prev = responses[qid] || { answer: null, status: 'NOT_VISITED', timeSpentSec: 0 };
      const updated: ExamResponse = {
        ...prev,
        answer: nextAnswer,
        status: nextStatus,
        markedForReview: nextStatus === 'MARKED' || nextStatus === 'ANSWERED_MARKED',
        timeSpentSec: (prev.timeSpentSec || 0) + spentDelta,
      };
      setResponses((p) => ({ ...p, [qid]: updated }));
      setSaveLabel('Saving...');
      try {
        await api.saveAttempt(attemptId, {
          questionId: qid,
          answer: updated.answer,
          status: updated.status,
          timeSpentSec: updated.timeSpentSec,
          remainingSeconds: remainingSec,
          activeQuestionId: nextActiveQid || qid,
        });
        setSaveLabel('Auto-saved');
      } catch {
        setSaveLabel('Offline (local)');
      }
    },
    [attemptId, remainingSec, responses]
  );

  const navigateTo = useCallback(
    (targetIdx: number) => {
      if (targetIdx < 0 || targetIdx >= questions.length) return;
      const targetQ = questions[targetIdx];
      qStartRef.current = Date.now();
      setCurrentIdx(targetIdx);
      setResponses((prev) => {
        const cur = prev[targetQ.questionId];
        if (!cur || cur.status === 'NOT_VISITED') {
          const updated = {
            ...(cur || { answer: null, timeSpentSec: 0 }),
            status: 'NOT_ANSWERED' as PaletteStatus,
          };
          api.saveAttempt(attemptId, {
            questionId: targetQ.questionId,
            status: 'NOT_ANSWERED',
            activeQuestionId: targetQ.questionId,
            remainingSeconds: remainingSec,
          }).catch(() => {});
          return { ...prev, [targetQ.questionId]: updated };
        }
        return prev;
      });
    },
    [attemptId, questions, remainingSec]
  );

  const handleAnswerChange = (val: string | string[]) => {
    if (!currentQuestion) return;
    const qid = currentQuestion.questionId;
    const status: PaletteStatus = isAttempted(val) ? 'ANSWERED' : 'NOT_ANSWERED';
    persistResponse(qid, val, status);
  };

  const handleMsqToggle = (opt: string) => {
    if (!currentQuestion) return;
    const prevAns = responses[currentQuestion.questionId]?.answer;
    const arr = Array.isArray(prevAns) ? [...prevAns] : [];
    const next = arr.includes(opt) ? arr.filter((x) => x !== opt) : [...arr, opt];
    handleAnswerChange(next);
  };

  const handleSaveAndNext = async () => {
    if (!currentQuestion) return;
    const qid = currentQuestion.questionId;
    const ans = responses[qid]?.answer ?? null;
    const nextStatus: PaletteStatus = isAttempted(ans) ? 'ANSWERED' : 'NOT_ANSWERED';
    const nextIdx = (currentIdx + 1) % questions.length;
    await persistResponse(qid, ans, nextStatus, questions[nextIdx]?.questionId);
    if (currentIdx < questions.length - 1) navigateTo(currentIdx + 1);
  };

  const handleMarkAndNext = async () => {
    if (!currentQuestion) return;
    const qid = currentQuestion.questionId;
    const ans = responses[qid]?.answer ?? null;
    const nextStatus: PaletteStatus = isAttempted(ans) ? 'ANSWERED_MARKED' : 'MARKED';
    const nextIdx = (currentIdx + 1) % questions.length;
    await persistResponse(qid, ans, nextStatus, questions[nextIdx]?.questionId);
    if (currentIdx < questions.length - 1) navigateTo(currentIdx + 1);
  };

  const handleClear = async () => {
    if (!currentQuestion) return;
    await persistResponse(currentQuestion.questionId, null, 'NOT_ANSWERED');
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') navigateTo(currentIdx + 1);
      if (e.key === 'ArrowLeft') navigateTo(currentIdx - 1);
      if (e.key === 'm' || e.key === 'M') handleMarkAndNext();
      if (e.key === 'Escape') {
        setShowPaper(false);
        setShowInstructions(false);
        setShowSubmitModal(false);
        setShowCalc(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Palette Counts
  const counts = useMemo(() => {
    const c = { ANSWERED: 0, NOT_ANSWERED: 0, NOT_VISITED: 0, MARKED: 0, ANSWERED_MARKED: 0 };
    questions.forEach((q) => {
      const st = responses[q.questionId]?.status || 'NOT_VISITED';
      c[st] = (c[st] || 0) + 1;
    });
    return c;
  }, [questions, responses]);

  const gaIndices = useMemo(
    () => questions.map((q, i) => (q.section === 'GA' || q.subject === 'General Aptitude' ? i : -1)).filter((i) => i >= 0),
    [questions]
  );
  const coreIndices = useMemo(
    () => questions.map((q, i) => (q.section !== 'GA' && q.subject !== 'General Aptitude' ? i : -1)).filter((i) => i >= 0),
    [questions]
  );

  const visibleIndices =
    activeSection === 'GA'
      ? gaIndices
      : activeSection === 'CORE'
      ? coreIndices
      : questions.map((_, i) => i);

  const shapeClass = (st: PaletteStatus) => {
    if (st === 'ANSWERED') return 'gate-shape-answered';
    if (st === 'NOT_ANSWERED') return 'gate-shape-not-answered';
    if (st === 'MARKED') return 'gate-shape-marked';
    if (st === 'ANSWERED_MARKED') return 'gate-shape-answered-marked';
    return 'gate-shape-not-visited';
  };

  if (loading || !attempt || !currentQuestion) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-slate-700 font-semibold">
        Loading GATE 2027 CBT Examination Environment...
      </div>
    );
  }

  const currentResp = responses[currentQuestion.questionId] || { answer: null, status: 'NOT_ANSWERED', timeSpentSec: 0 };
  const isLowTime = remainingSec < 600;
  const negDisplay =
    currentQuestion.questionType === 'MCQ'
      ? currentQuestion.marks === 2
        ? '2/3'
        : '1/3'
      : '0';

  return (
    <div className="h-screen flex flex-col bg-white text-slate-900 overflow-hidden select-none">
      {/* Top GATE Official Header Bar */}
      <header className="h-14 bg-gradient-to-r from-[#1e4f7a] via-[#2c77b8] to-[#5ea0c9] text-white px-4 flex items-center justify-between shrink-0 border-b-2 border-[#173e61]">
        <div className="flex items-center gap-4 min-w-0">
          <div className="font-black text-xl tracking-tight leading-none bg-white text-[#1e4f7a] px-2.5 py-1 rounded">
            GATE<span className="text-sky-600 text-xs align-top ml-0.5">2027</span>
          </div>
          <div className="hidden sm:block truncate">
            <div className="font-bold text-sm sm:text-base leading-tight">
              Graduate Aptitude Test in Engineering
            </div>
            <div className="text-[10px] text-sky-100">
              Organised by Indian Institute of Technology Madras · {attempt.syllabusVersion.replace('_', ' ')}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <button
            onClick={() => setShowCalc((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/15 hover:bg-white/25 border border-white/30 transition"
          >
            <Calculator className="w-3.5 h-3.5" /> Calculator
          </button>
          <button
            onClick={() => setShowPaper(true)}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/15 hover:bg-white/25 border border-white/30 transition"
          >
            <FileText className="w-3.5 h-3.5" /> Question Paper
          </button>
          <button
            onClick={() => setShowInstructions(true)}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-white/15 hover:bg-white/25 border border-white/30 transition"
          >
            <Info className="w-3.5 h-3.5" /> Instructions
          </button>
          <button
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="p-1.5 rounded bg-white/15 hover:bg-white/25 border border-white/30"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Dark Sub-strip with Test Category Badge + Paper Name */}
      <div className="bg-[#343a40] text-white text-xs px-4 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-orange-500 text-white text-[10px] font-extrabold uppercase tracking-wider shrink-0">
            {attempt.testCategory ||
              (attempt.testId?.startsWith('PYQ_')
                ? 'OFFICIAL PYQ PAPER'
                : attempt.testId?.startsWith('SEC_')
                ? 'SECTIONAL TEST'
                : attempt.testId?.startsWith('CH_')
                ? 'CHAPTER TEST'
                : attempt.testId?.includes('FULL')
                ? 'FULL LENGTH MOCK'
                : `${attempt.mode} TEST`)}
          </span>
          <span className="font-semibold truncate">{attempt.title}</span>
        </div>
        <span className="inline-flex items-center gap-1 text-emerald-300 text-[11px] shrink-0">
          <CheckCircle2 className="w-3 h-3" /> {saveLabel}
        </span>
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT PANE: Sections + Question + Action Footer */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-slate-300">
          {/* Section Tabs & Timer Row */}
          <div className="px-4 py-2 bg-[#f3f6fb] border-b border-slate-300 flex items-center justify-between gap-2 flex-wrap shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-slate-600 mr-1">Sections:</span>
              <button
                onClick={() => setActiveSection('ALL')}
                className={`px-3 py-1 rounded text-xs font-bold border transition ${
                  activeSection === 'ALL'
                    ? 'bg-[#2c77b8] text-white border-[#1e4f7a]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                All ({questions.length})
              </button>
              {gaIndices.length > 0 && (
                <button
                  onClick={() => {
                    setActiveSection('GA');
                    navigateTo(gaIndices[0]);
                  }}
                  className={`px-3 py-1 rounded text-xs font-bold border transition ${
                    activeSection === 'GA'
                      ? 'bg-[#2c77b8] text-white border-[#1e4f7a]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  General Aptitude ({gaIndices.length})
                </button>
              )}
              {coreIndices.length > 0 && (
                <button
                  onClick={() => {
                    setActiveSection('CORE');
                    navigateTo(coreIndices[0]);
                  }}
                  className={`px-3 py-1 rounded text-xs font-bold border transition ${
                    activeSection === 'CORE'
                      ? 'bg-[#2c77b8] text-white border-[#1e4f7a]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {attempt.paper} Core ({coreIndices.length})
                </button>
              )}
            </div>

            <div className={`font-mono font-extrabold text-sm px-3 py-1 rounded border ${
              isLowTime
                ? 'bg-red-50 text-red-700 border-red-300 animate-pulse'
                : 'bg-white text-slate-900 border-slate-300'
            }`}>
              Time Left : {formatClock(remainingSec)}
            </div>
          </div>

          {/* Question Type & Marking Scheme Row */}
          <div className="px-4 py-1.5 border-b border-slate-300 bg-white flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-3">
              <span className="font-bold text-slate-800">
                Question Type : <span className="text-[#1e4f7a]">{currentQuestion.questionType}</span>
              </span>
              <span className="hidden sm:inline text-slate-500">
                {currentQuestion.subject} · {currentQuestion.topic}
              </span>
            </div>
            <div className="font-semibold text-slate-700">
              Marks for correct answer{' '}
              <span className="text-emerald-700 font-bold">{currentQuestion.marks}</span>
              <span className="mx-2 text-slate-300">|</span>
              Negative Marks{' '}
              <span className={negDisplay === '0' ? 'text-emerald-700 font-bold' : 'text-red-600 font-bold'}>
                {negDisplay}
              </span>
            </div>
          </div>

          {/* Question Statement & Inputs */}
          <div className="flex-1 overflow-y-auto p-6 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-4">
              <h2 className="text-base font-extrabold text-slate-900">
                Question No. {currentIdx + 1}
              </h2>
              <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                currentQuestion.source === 'AI_GENERATED'
                  ? 'bg-purple-100 text-purple-700'
                  : currentQuestion.source === 'PYQ'
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-slate-100 text-slate-700'
              }`}>
                {currentQuestion.source === 'AI_GENERATED' ? 'AI Verified' : currentQuestion.source}
              </span>
            </div>

            <MathText text={currentQuestion.question} className="text-[15px] text-slate-900 mb-6" />

            {/* MCQ */}
            {currentQuestion.questionType === 'MCQ' && (
              <div className="space-y-3 max-w-3xl">
                {(currentQuestion.options || []).map((opt, idx) => {
                  const selected = currentResp.answer === opt;
                  return (
                    <label
                      key={idx}
                      className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition ${
                        selected
                          ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-400'
                          : 'bg-white border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={currentQuestion.questionId}
                        checked={selected}
                        onChange={() => handleAnswerChange(opt)}
                        className="mt-1 w-4 h-4 accent-blue-700"
                      />
                      <span className="font-bold text-xs text-slate-500 mt-0.5">({String.fromCharCode(65 + idx)})</span>
                      <MathText text={opt} className="text-sm text-slate-900 flex-1" />
                    </label>
                  );
                })}
              </div>
            )}

            {/* MSQ */}
            {currentQuestion.questionType === 'MSQ' && (
              <div className="space-y-3 max-w-3xl">
                <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1.5 rounded-lg inline-block mb-1">
                  Multiple Select Question: One or more options may be correct. No negative marking &amp; no partial credit.
                </div>
                {(currentQuestion.options || []).map((opt, idx) => {
                  const selected = Array.isArray(currentResp.answer) && currentResp.answer.includes(opt);
                  return (
                    <label
                      key={idx}
                      className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition ${
                        selected
                          ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-400'
                          : 'bg-white border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => handleMsqToggle(opt)}
                        className="mt-1 w-4 h-4 accent-indigo-700 rounded"
                      />
                      <span className="font-bold text-xs text-slate-500 mt-0.5">({String.fromCharCode(65 + idx)})</span>
                      <MathText text={opt} className="text-sm text-slate-900 flex-1" />
                    </label>
                  );
                })}
              </div>
            )}

            {/* NAT */}
            {currentQuestion.questionType === 'NAT' && (
              <div>
                <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg inline-block">
                  Numerical Answer Type: Use the virtual keypad below. Zero negative marking.
                </div>
                <NatKeypad
                  value={typeof currentResp.answer === 'string' ? currentResp.answer : ''}
                  onChange={(v) => handleAnswerChange(v)}
                />
              </div>
            )}
          </div>

          {/* Bottom Official Action Bar */}
          <footer className="px-4 py-3 bg-[#f8fafc] border-t border-slate-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                onClick={handleMarkAndNext}
                className="px-4 py-2 rounded border border-slate-400 bg-white hover:bg-purple-50 text-xs font-bold text-slate-800 transition"
              >
                Mark for Review &amp; Next
              </button>
              <button
                onClick={handleClear}
                className="px-4 py-2 rounded border border-slate-400 bg-white hover:bg-red-50 text-xs font-bold text-slate-800 transition"
              >
                Clear Response
              </button>
            </div>
            <div className="flex items-center gap-2">
              {currentIdx > 0 && (
                <button
                  onClick={() => navigateTo(currentIdx - 1)}
                  className="px-3.5 py-2 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
                >
                  Previous
                </button>
              )}
              <button
                onClick={handleSaveAndNext}
                className="px-5 py-2 rounded bg-[#2c77b8] hover:bg-[#1e4f7a] text-white text-xs font-bold shadow-sm transition"
              >
                Save &amp; Next
              </button>
            </div>
          </footer>
        </div>

        {/* RIGHT SIDEBAR: Candidate Avatar + Legend + Question Palette + Submit */}
        <aside className="hidden md:flex flex-col w-[270px] shrink-0 bg-[#eef5fb]">
          {/* Candidate Box */}
          <div className="p-3 bg-white border-b border-slate-300 flex items-center gap-3">
            <div className="w-12 h-12 rounded border border-slate-300 bg-gradient-to-b from-slate-200 to-slate-400 flex items-center justify-center text-slate-700 shrink-0">
              <User className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-slate-900 truncate">{candidateName}</div>
              <div className="text-[11px] text-slate-500">Paper: GATE {attempt.paper}</div>
            </div>
          </div>

          {/* 5-State Official Legend */}
          <div className="p-3 bg-white border-b border-slate-300 grid grid-cols-2 gap-y-2.5 gap-x-2 text-[10.5px] font-semibold text-slate-700">
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-6 flex items-center justify-center text-[10px] gate-shape-answered shrink-0">{counts.ANSWERED}</span>
              <span>Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-6 flex items-center justify-center text-[10px] gate-shape-not-answered shrink-0">{counts.NOT_ANSWERED}</span>
              <span>Not Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-6 flex items-center justify-center text-[10px] gate-shape-not-visited shrink-0">{counts.NOT_VISITED}</span>
              <span>Not Visited</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-6 h-6 flex items-center justify-center text-[10px] gate-shape-marked shrink-0">{counts.MARKED}</span>
              <span>Marked for Review</span>
            </div>
            <div className="col-span-2 flex items-center gap-1.5">
              <span className="w-6 h-6 flex items-center justify-center text-[10px] gate-shape-answered-marked shrink-0">{counts.ANSWERED_MARKED}</span>
              <span className="leading-tight">Answered &amp; Marked for Review (evaluated)</span>
            </div>
          </div>

          {/* Blue Section Bar */}
          <div className="bg-[#2c77b8] text-white px-3 py-1.5 text-xs font-bold">
            {activeSection === 'GA' ? 'General Aptitude' : activeSection === 'CORE' ? `GATE ${attempt.paper} Core` : 'Choose a Question'}
          </div>

          {/* Numbered Palette Grid */}
          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-4 gap-2">
              {visibleIndices.map((idx) => {
                const q = questions[idx];
                const st = responses[q.questionId]?.status || 'NOT_VISITED';
                const isActive = idx === currentIdx;
                return (
                  <button
                    key={q.questionId}
                    onClick={() => navigateTo(idx)}
                    className={`h-9 w-full flex items-center justify-center text-xs font-bold transition ${shapeClass(st)} ${
                      isActive ? 'ring-2 ring-offset-1 ring-slate-900 scale-105' : ''
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Submit Footer */}
          <div className="p-3 bg-white border-t border-slate-300">
            <button
              onClick={() => setShowSubmitModal(true)}
              className="w-full py-2.5 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-sm font-bold shadow transition"
            >
              Submit
            </button>
          </div>
        </aside>
      </div>

      {/* Floating Virtual Scientific Calculator */}
      {showCalc && <VirtualCalculator onClose={() => setShowCalc(false)} />}

      {/* Question Paper Modal */}
      {showPaper && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-[#1e4f7a] text-white flex items-center justify-between">
              <span className="font-bold">Full Question Paper — {attempt.title}</span>
              <button onClick={() => setShowPaper(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {questions.map((q, i) => (
                <div key={q.questionId} className="pb-4 border-b border-slate-200">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 mb-1">
                    <span>Q.{i + 1} ({q.questionType} · {q.marks}M) — {q.subject}</span>
                    <button
                      onClick={() => {
                        navigateTo(i);
                        setShowPaper(false);
                      }}
                      className="text-blue-600 hover:underline"
                    >
                      Jump to Q.{i + 1}
                    </button>
                  </div>
                  <MathText text={q.question} className="text-sm" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Instructions Modal */}
      {showInstructions && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-[#1e4f7a] text-white flex items-center justify-between">
              <span className="font-bold">GATE 2027 Examination Instructions</span>
              <button onClick={() => setShowInstructions(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 text-sm space-y-2.5 text-slate-700 leading-relaxed">
              <p><strong>1. Marking Scheme:</strong> MCQ carries negative marking (1-mark: <code>-1/3</code>, 2-mark: <code>-2/3</code>). MSQ and NAT carry <strong>zero negative marking</strong>.</p>
              <p><strong>2. MSQ Evaluation:</strong> No partial credit is awarded; all correct options (and no incorrect options) must be selected.</p>
              <p><strong>3. Auto-Save &amp; Timer:</strong> Every response auto-saves immediately. The test auto-submits when the timer reaches <code>00:00:00</code>.</p>
              <p><strong>4. Palette Review:</strong> Questions marked <em>Answered &amp; Marked for Review</em> <strong>ARE evaluated</strong>.</p>
              <p><strong>5. Keyboard Shortcuts:</strong> <code>← / →</code> navigate questions · <code>M</code> Mark for Review &amp; Next · <code>Esc</code> close dialogs.</p>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Submit Dialog */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-[#1e4f7a] text-white flex items-center justify-between">
              <span className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-300" /> Confirm Submission</span>
              <button onClick={() => setShowSubmitModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5">
              <p className="text-sm text-slate-600 mb-4">Are you sure you want to submit your examination? Review your status summary:</p>
              <div className="grid grid-cols-2 gap-2 text-xs mb-5">
                <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 font-bold text-emerald-800">Answered: {counts.ANSWERED}</div>
                <div className="p-2.5 rounded bg-red-50 border border-red-200 font-bold text-red-800">Not Answered: {counts.NOT_ANSWERED}</div>
                <div className="p-2.5 rounded bg-slate-100 border border-slate-300 font-bold text-slate-700">Not Visited: {counts.NOT_VISITED}</div>
                <div className="p-2.5 rounded bg-purple-50 border border-purple-200 font-bold text-purple-800">Marked / Ans+Marked: {counts.MARKED + counts.ANSWERED_MARKED}</div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowSubmitModal(false)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Resume Exam
                </button>
                <button
                  disabled={submitting}
                  onClick={() => commitSubmit(false)}
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  {submitting ? 'Evaluating...' : 'Yes, Final Submit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
