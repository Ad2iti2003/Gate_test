'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import { api, formatDuration } from '@/lib/api';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  Megaphone,
  ArrowRight,
  ClipboardList,
  Hourglass,
  Trophy,
  TrendingUp,
  Flame,
  Calendar,
  BookOpen,
  Play,
  BarChart3,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';

const DONUT_COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444'];

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    api
      .getDashboard()
      .then((res) => setData(res))
      .catch((e) => setError(e.message || 'Could not load dashboard. Ensure backend is running on port 4000.'))
      .finally(() => setLoading(false));
  }, []);

  const launchQuickMock = async (testId?: string) => {
    if (!testId) {
      router.push('/exams');
      return;
    }
    setLaunching(true);
    try {
      const { attempt } = await api.startAttempt({ testId });
      router.push(`/exam/${attempt.attemptId}`);
    } catch (e: any) {
      alert(e.message);
      setLaunching(false);
    }
  };

  if (loading) {
    return (
      <AppShell pageTitle="Dashboard">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell pageTitle="Dashboard">
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
          <div>
            <div className="font-bold">Backend API unreachable</div>
            <p className="text-sm mt-1">{error}</p>
            <p className="text-xs mt-2 font-mono bg-red-100 inline-block px-2 py-1 rounded">
              Start backend: npm run dev:backend &nbsp;|&nbsp; AI Service: npm run dev:ai
            </p>
          </div>
        </div>
      </AppShell>
    );
  }

  const { user, stats, bestSubject, lastResult, weakSubjects, summaryBuckets, trend, recentResults, availableTests } = data;
  const donutData = [
    { name: 'Excellent (70-100%)', value: summaryBuckets.excellent || 0 },
    { name: 'Good (50-69%)', value: summaryBuckets.good || 0 },
    { name: 'Average (40-49%)', value: summaryBuckets.average || 0 },
    { name: 'Poor (0-39%)', value: summaryBuckets.poor || 0 },
  ];
  const totalSubjects = donutData.reduce((s, d) => s + d.value, 0);
  const lastPct = lastResult ? lastResult.percentage : 0;
  const ringData = [
    { name: 'Score', value: Math.max(0, lastPct) },
    { name: 'Remaining', value: Math.max(0, 100 - lastPct) },
  ];

  return (
    <AppShell pageTitle="Dashboard" pendingCount={stats.pendingQuestionsForAdmin}>
      {/* Welcome Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Welcome back, <span className="font-semibold text-slate-700 dark:text-slate-200">{user.name}</span>! Target Paper: <span className="font-semibold text-blue-600">GATE {user.targetPaper}</span> · Default Syllabus: <span className="font-semibold text-emerald-600">GATE 2027</span>
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 shadow-sm">
          <Calendar className="w-4 h-4 text-blue-600" />
          {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </div>
      </div>

      {/* Live Banner (CBT NOVA inspired) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900 p-4 mb-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-l-4 border-l-blue-600">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600 shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
              GATE 2027 Mock Series is Live! (70% PYQ + 30% SymPy-Verified AI)
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Estimated All India Rank: <span className="font-bold text-blue-600">#{stats.estimatedRank}</span> / {stats.totalStudents} active peers · Readiness Score: <span className="font-bold text-emerald-600">{stats.readinessScore}/100</span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">GATE DA</span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">GATE CS</span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">ISRO / PSU</span>
          <button
            disabled={launching}
            onClick={() => launchQuickMock(availableTests?.[0]?.testId)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition"
          >
            {launching ? 'Launching...' : 'Start Full Mock'} <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 KPI Cards (CBT NOVA + MockTest Hub fused) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Completed Tests</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">{stats.completedTests}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Avg time: {formatDuration(stats.avgTimeSec)}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Hourglass className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Pending Tests</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">{stats.pendingTests}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{stats.approvedQuestions} approved Qs ready</div>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Best Subject</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white truncate">{bestSubject?.subject || '—'}</div>
            <div className="text-xs text-amber-700 dark:text-amber-300 font-semibold">{bestSubject ? `${bestSubject.percentage}% Score` : 'No attempts yet'}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900 p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Average Score</div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-tight">{stats.avgScore}%</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Best score: {stats.bestScore}%</div>
          </div>
        </div>
      </div>

      {/* Middle Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        {/* Last Exam Performance Ring */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm">Last Exam Performance</h2>
            <Link href="/results" className="text-xs font-semibold text-blue-600 hover:underline">View all</Link>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-28 h-28 relative shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={ringData} innerRadius={36} outerRadius={50} startAngle={90} endAngle={-270} dataKey="value" stroke="none">
                    <Cell fill="#2563eb" />
                    <Cell fill="#e2e8f0" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">{lastPct}%</span>
                <span className="text-[9px] text-slate-500">Overall</span>
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {lastResult?.title || 'No completed tests yet'}
              </div>
              {lastResult && (
                <>
                  <div className="text-xs text-blue-600 font-semibold mt-0.5">
                    {lastResult.score} / {lastResult.maxScore} marks · Acc {lastResult.accuracy}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {new Date(lastResult.submittedAt).toLocaleString()}
                  </div>
                  <Link
                    href={`/results/${lastResult.attemptId}`}
                    className="mt-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
                  >
                    Review Result <ArrowRight className="w-3 h-3" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Weak Subjects Card */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm">Weak Subjects (Score &lt; 65%)</h2>
            <Link href="/custom-test" className="text-xs font-semibold text-blue-600 hover:underline">Drill now</Link>
          </div>
          {stats.completedTests === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 font-medium">
              Complete your first test to identify weak subjects.
            </div>
          ) : weakSubjects.length === 0 ? (
            <div className="py-8 text-center text-xs text-emerald-600 font-semibold">
              <CheckCircle2 className="w-7 h-7 mx-auto mb-1.5" />
              All attempted subjects are above 65%!
            </div>
          ) : (
            <div className="space-y-3">
              {weakSubjects.slice(0, 4).map((w: any) => (
                <div key={w.subject} className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${w.percentage < 40 ? 'bg-red-500' : 'bg-amber-500'}`} />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">{w.subject}</span>
                  </div>
                  <span className={`text-xs font-bold ${w.percentage < 40 ? 'text-red-600' : 'text-amber-600'}`}>
                    {w.percentage}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Subject Summary Donut */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Subject Summary</h2>
          <div className="flex items-center gap-4">
            <div className="w-28 h-28 relative shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={donutData.map((d) => ({ ...d, v: d.value || 0.001 }))} innerRadius={34} outerRadius={50} dataKey="v" stroke="none">
                    {donutData.map((_entry, idx) => (
                      <Cell key={idx} fill={DONUT_COLORS[idx]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">{totalSubjects}</span>
                <span className="text-[9px] text-slate-500">Subjects</span>
              </div>
            </div>
            <div className="flex-1 space-y-1.5 text-xs">
              {donutData.map((d, idx) => (
                <div key={d.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: DONUT_COLORS[idx] }} />
                    <span className="truncate">{d.name}</span>
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white">{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Performance Trend Chart */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">Performance Trend</h2>
            <p className="text-xs text-slate-500">Score percentage trajectory across mock attempts</p>
          </div>
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Last 30 Days
          </span>
        </div>
        <div className="h-56 w-full">
          {trend.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 gap-2">
              <TrendingUp className="w-7 h-7 text-slate-400" />
              <span>No completed test scores yet — complete your first test to track your trend!</span>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <defs>
                  <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(val: any) => [`${val}%`, 'Score']}
                />
                <Area type="monotone" dataKey="score" stroke="#2563eb" strokeWidth={2.5} fill="url(#scoreGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Bottom Row: Quick Actions + Your Progress + Recent Activity (MockTest Hub inspired) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Quick Actions</h2>
          <p className="text-xs text-slate-500 mb-4">Jump directly into preparation tasks</p>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/exams" className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white p-4 flex flex-col items-center justify-center gap-1.5 font-bold text-xs shadow-sm transition">
              <BookOpen className="w-5 h-5" /> Browse Exams
            </Link>
            <Link href="/custom-test" className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white p-4 flex flex-col items-center justify-center gap-1.5 font-bold text-xs shadow-sm transition">
              <Play className="w-5 h-5" /> 70:30 Mock
            </Link>
            <Link href="/ai-generator" className="rounded-xl bg-purple-600 hover:bg-purple-700 text-white p-4 flex flex-col items-center justify-center gap-1.5 font-bold text-xs shadow-sm transition">
              <Sparkles className="w-5 h-5" /> AI Lab
            </Link>
            <Link href="/results" className="rounded-xl bg-orange-500 hover:bg-orange-600 text-white p-4 flex flex-col items-center justify-center gap-1.5 font-bold text-xs shadow-sm transition">
              <BarChart3 className="w-5 h-5" /> View Results
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-1">Your Progress</h2>
          <p className="text-xs text-slate-500 mb-4">Personalized goals &amp; streak tracking</p>
          <div className="text-center py-2 mb-4 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-100 dark:border-orange-900">
            <div className="flex items-center justify-center gap-1.5 text-2xl font-extrabold text-orange-600">
              <Flame className="w-6 h-6" /> {user.streakDays} Days
            </div>
            <div className="text-[11px] text-slate-500">Longest streak: {user.longestStreak} days</div>
          </div>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Today&apos;s Goal</span>
                <span>{(lastResult?.attempted ?? 0)} / {user.dailyGoal} Qs</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.min(100, ((lastResult?.attempted ?? 0) / Math.max(1, user.dailyGoal)) * 100)}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-semibold mb-1">
                <span>Weekly Progress</span>
                <span>{recentResults.reduce((s: number, r: any) => s + (r.attempted ?? 0), 0)} / {user.weeklyGoal} Qs</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(100, (recentResults.reduce((s: number, r: any) => s + (r.attempted ?? 0), 0) / Math.max(1, user.weeklyGoal)) * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm mb-3">Recent Activity</h2>
          <div className="space-y-2.5">
            {data.pendingAttempts?.map((att: any) => (
              <Link
                key={att.attemptId}
                href={`/exam/${att.attemptId}`}
                className="block p-3 rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{att.title}</span>
                  <span className="text-[10px] font-extrabold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full shrink-0">RESUME</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1">In progress · Click to continue exam</div>
              </Link>
            ))}
            {recentResults.length === 0 && (!data.pendingAttempts || data.pendingAttempts.length === 0) ? (
              <p className="text-xs text-slate-500">No recent completed tests yet — start a mock test to see your own activity here.</p>
            ) : (
              recentResults.map((r: any) => (
                <Link
                  key={r.attemptId}
                  href={`/results/${r.attemptId}`}
                  className="block p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{r.title}</span>
                    <span className="text-xs font-extrabold text-blue-600 shrink-0">{r.percentage}%</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {formatDuration(r.totalTimeSpentSec)}</span>
                    <span>{r.correct}C / {r.incorrect}W</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">{r.paper}</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
