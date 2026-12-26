'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  BookOpen,
  FileText,
  Sparkles,
  PlusSquare,
  BarChart3,
  Trophy,
  Bookmark,
  Layers,
  ShieldCheck,
  Settings,
  Bell,
  Moon,
  Sun,
  Menu,
  X,
  Rocket,
  ArrowRight,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: Home },
  { href: '/exams', label: 'Mock Tests', icon: FileText },
  { href: '/custom-test', label: '70:30 Test Builder', icon: PlusSquare },
  { href: '/pyq', label: 'PYQ Database', icon: BookOpen },
  { href: '/ai-generator', label: 'AI Question Lab', icon: Sparkles },
  { href: '/syllabus', label: 'Syllabus (2027/26)', icon: Layers },
  { href: '/results', label: 'Test Results', icon: BarChart3 },
  { href: '/leaderboard', label: 'AIR Leaderboard', icon: Trophy },
  { href: '/saved', label: 'Saved & Revision', icon: Bookmark },
  { href: '/admin', label: 'Admin Panel', icon: ShieldCheck },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function AppShell({
  children,
  pageTitle,
  pendingCount,
}: {
  children: React.ReactNode;
  pageTitle?: string;
  pendingCount?: number;
}) {
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('gp_theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
      setDark(true);
    }
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('gp_theme', next ? 'dark' : 'light');
  };

  const renderNav = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white font-black text-lg shadow-sm">
          G
        </div>
        <div>
          <div className="font-extrabold text-slate-900 dark:text-white tracking-tight leading-none text-base">
            GATEPulse
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Practice. Improve. Succeed.
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                active
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 font-semibold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-blue-600 dark:text-blue-400' : ''}`} />
              <span className="truncate">{item.label}</span>
              {item.href === '/admin' && pendingCount && pendingCount > 0 ? (
                <span className="ml-auto px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                  {pendingCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Bottom CTA promo card inspired by CBT NOVA */}
      <div className="p-3.5">
        <div className="rounded-2xl bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 p-4 text-white shadow-lg relative overflow-hidden">
          <div className="flex items-center gap-2 text-blue-200 text-[11px] font-semibold uppercase tracking-wide">
            <Rocket className="w-3.5 h-3.5" /> GATE 2027 Ready
          </div>
          <p className="text-sm font-bold mt-1.5 leading-snug">
            Launch a 70:30 full mock test now!
          </p>
          <p className="text-[11px] text-blue-100/80 mt-1">
            Official IIT Madras 2027 syllabus &amp; real CBT timer.
          </p>
          <Link
            href="/exams"
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white text-blue-800 text-xs font-bold hover:bg-blue-50 transition"
          >
            Start Practice <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f8fc] dark:bg-[#0b1120]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 sticky top-0 h-screen">
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 bg-white dark:bg-slate-900 h-full shadow-2xl z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
            {renderNav()}
          </div>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="font-bold text-slate-900 dark:text-white truncate">
              {pageTitle || 'GATEPulse'}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
              Syllabus: GATE 2027 (IITM)
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              title="Toggle theme"
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              href="/admin"
              title="Admin approval notifications"
              className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 transition"
            >
              <Bell className="w-4 h-4" />
              {(pendingCount ?? 3) > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {pendingCount ?? 3}
                </span>
              )}
            </Link>
            <Link
              href="/settings"
              className="flex items-center gap-2.5 pl-2 pr-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 transition"
            >
              <div className="w-7 h-7 rounded-full bg-blue-900 text-white text-xs font-bold flex items-center justify-center">
                AS
              </div>
              <span className="hidden sm:inline text-xs font-semibold text-slate-700 dark:text-slate-200">
                Aditi Sharma
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
