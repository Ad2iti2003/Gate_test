'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { Trophy, Flame, MapPin } from 'lucide-react';

export default function LeaderboardPage() {
  const [entries, setEntries] = useState<any[]>([]);
  const [paper, setPaper] = useState('ALL');

  useEffect(() => {
    api.getLeaderboard(paper).then((res) => setEntries(res.leaderboard || []));
  }, [paper]);

  return (
    <AppShell pageTitle="All India Rank Leaderboard">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-500" /> All India Leaderboard (GATE 2027)
          </h1>
          <p className="text-sm text-slate-500">
            Shows <strong>only real registered students</strong> &amp; their actual completed test attempts. Every student uses a separate Login ID.
          </p>
        </div>
        <select value={paper} onChange={(e) => setPaper(e.target.value)} className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold">
          <option value="ALL">All Papers</option>
          <option value="DA">GATE DA</option>
          <option value="CS">GATE CS</option>
        </select>
      </div>

      {entries.length <= 1 && (
        <div className="mb-4 p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200">
          Currently <strong>{entries.length}</strong> registered student account exists. Other students can click <strong>Register / Switch Student</strong> in the top-right profile menu (or visit <code>/login</code>) to create their own Login ID &amp; compete here without mixing attempts.
        </div>
      )}

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-xs text-slate-500 uppercase tracking-wide">
              <th className="py-3 px-4 text-left">AIR</th>
              <th className="py-3 px-4 text-left">Candidate</th>
              <th className="py-3 px-4 text-center">Login ID</th>
              <th className="py-3 px-4 text-center">Paper</th>
              <th className="py-3 px-4 text-center">Tests</th>
              <th className="py-3 px-4 text-center">Streak</th>
              <th className="py-3 px-4 text-center">Avg Score</th>
              <th className="py-3 px-4 text-right">Percentile</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr
                key={e.userId}
                className={`border-b border-slate-100 dark:border-slate-800 ${
                  e.isCurrentUser ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold' : ''
                }`}
              >
                <td className="py-3.5 px-4 font-extrabold">
                  <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs ${
                    e.rank === 1
                      ? 'bg-amber-100 text-amber-800'
                      : e.rank === 2
                      ? 'bg-slate-200 text-slate-800'
                      : e.rank === 3
                      ? 'bg-orange-100 text-orange-800'
                      : 'text-slate-600'
                  }`}>
                    #{e.rank}
                  </span>
                </td>
                <td className="py-3.5 px-4">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    {e.name}
                    {e.isCurrentUser && <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-600 text-white font-bold">YOU</span>}
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-1"><MapPin className="w-3 h-3" /> {e.city}</div>
                </td>
                <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-500">{e.loginId}</td>
                <td className="py-3.5 px-4 text-center"><span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-xs font-bold">{e.targetPaper}</span></td>
                <td className="py-3.5 px-4 text-center text-xs">{e.testsCompleted}</td>
                <td className="py-3.5 px-4 text-center text-xs text-orange-600 font-bold"><Flame className="w-3.5 h-3.5 inline mr-0.5" />{e.streakDays}d</td>
                <td className="py-3.5 px-4 text-center font-extrabold text-blue-600">{e.avgScore}%</td>
                <td className="py-3.5 px-4 text-right font-bold text-emerald-600">{e.percentile}%ile</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
