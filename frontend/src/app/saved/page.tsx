'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AppShell from '@/components/AppShell';
import MathText from '@/components/MathText';
import { api } from '@/lib/api';
import { Bookmark, Trash2, RotateCcw, Play } from 'lucide-react';

export default function SavedPage() {
  const router = useRouter();
  const [bookmarks, setBookmarks] = useState<any[]>([]);
  const [revision, setRevision] = useState<any[]>([]);

  const load = () => {
    api.getBookmarks().then((res) => {
      setBookmarks(res.bookmarks || []);
      setRevision(res.revisionQuestions || []);
    });
  };

  useEffect(() => {
    load();
  }, []);

  const remove = async (questionId: string) => {
    await api.removeBookmark(questionId);
    load();
  };

  const startRevisionTest = async () => {
    if (revision.length === 0) return;
    const { attempt } = await api.startAttempt({
      title: `Revision Mode — ${revision.length} Missed Questions`,
      paper: revision[0].paper || 'DA',
      mode: 'GATE',
      durationMinutes: 30,
      questionIds: revision.map((q) => q.questionId),
    });
    router.push(`/exam/${attempt.attemptId}`);
  };

  return (
    <AppShell pageTitle="Saved Bookmarks & Revision Mode">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Bookmark className="w-6 h-6 text-amber-500" /> Saved Questions ({bookmarks.length})
          </h1>
          {bookmarks.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 text-center text-sm text-slate-500">
              No bookmarked questions yet. Save tricky questions from the PYQ Database!
            </div>
          ) : (
            bookmarks.map((b) => (
              <div key={b.bookmarkId} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-500">
                    {b.question.questionId} · {b.question.paper} · {b.question.subject}
                  </div>
                  <button onClick={() => remove(b.questionId)} className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <MathText text={b.question.question} className="text-sm" />
                {b.note && (
                  <div className="text-xs italic bg-amber-50 dark:bg-amber-950/30 border border-amber-200 px-3 py-2 rounded-lg text-amber-900 dark:text-amber-200">
                    Note: {b.note}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Revision Mode Card */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm h-fit space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-slate-900 dark:text-white">
            <RotateCcw className="w-5 h-5 text-blue-600" /> Smart Revision Mode
          </div>
          <p className="text-xs text-slate-500">
            Re-attempt every question you answered incorrectly in previous mocks inside a timed CBT session.
          </p>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-center">
            <div className="text-3xl font-black text-blue-700 dark:text-blue-300">{revision.length}</div>
            <div className="text-xs text-slate-500">Missed questions queued for retry</div>
          </div>
          <button
            disabled={revision.length === 0}
            onClick={startRevisionTest}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Play className="w-3.5 h-3.5" /> Start Revision Session
          </button>
        </div>
      </div>
    </AppShell>
  );
}
