'use client';

import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { Save, CheckCircle2 } from 'lucide-react';

export default function SettingsPage() {
  const [form, setForm] = useState({
    name: 'Aditi Sharma',
    email: 'aditi@gatepulse.in',
    targetPaper: 'DA',
    syllabusVersion: 'GATE_2027',
    dailyGoal: 15,
    weeklyGoal: 80,
    city: 'Bengaluru',
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api.getMe().then((res) => {
      if (res.user) setForm((f) => ({ ...f, ...res.user }));
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.updateMe(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <AppShell pageTitle="Settings & Preparation Goals">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mb-1">Profile &amp; Preferences</h1>
        <p className="text-sm text-slate-500 mb-6">Configure your default target paper, active syllabus version, and study streak goals.</p>

        <form onSubmit={handleSave} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Full Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">City</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Primary GATE Paper</label>
              <select value={form.targetPaper} onChange={(e) => setForm({ ...form, targetPaper: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold">
                <option value="DA">GATE DA — Data Science &amp; AI</option>
                <option value="CS">GATE CS — Computer Science &amp; IT</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Default Syllabus Version</label>
              <select value={form.syllabusVersion} onChange={(e) => setForm({ ...form, syllabusVersion: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/30 text-sm font-semibold">
                <option value="GATE_2027">GATE 2027 (Revised Default)</option>
                <option value="GATE_2026">GATE 2026 (Archived)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold mb-1">Daily Question Goal</label>
              <input type="number" min={1} max={100} value={form.dailyGoal} onChange={(e) => setForm({ ...form, dailyGoal: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Weekly Question Goal</label>
              <input type="number" min={5} max={500} value={form.weeklyGoal} onChange={(e) => setForm({ ...form, weeklyGoal: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">
              <Save className="w-4 h-4" /> Save Preferences
            </button>
            {saved && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" /> Saved!
              </span>
            )}
          </div>
        </form>
      </div>
    </AppShell>
  );
}
