'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { LogIn, UserPlus, CheckCircle2, ShieldCheck, ArrowLeft } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER'>('LOGIN');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [targetPaper, setTargetPaper] = useState<'DA' | 'CS'>('DA');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdInfo, setCreatedInfo] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setCreatedInfo(null);
    try {
      if (mode === 'LOGIN') {
        const res = await api.login(identifier, password);
        localStorage.setItem('gp_token', res.token);
        localStorage.setItem('gp_user', JSON.stringify(res.user));
        router.push('/');
      } else {
        const res = await api.register({ name, email, password, targetPaper, city });
        localStorage.setItem('gp_token', res.token);
        localStorage.setItem('gp_user', JSON.stringify(res.user));
        setCreatedInfo(res.user);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f8fc] dark:bg-[#0b1120] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-black text-2xl flex items-center justify-center shadow-md mb-3">
            G
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">GATEPulse Student Portal</h1>
          <p className="text-xs text-slate-500 mt-1">
            Each student gets a unique Login ID &amp; isolated dashboard, attempts, and results.
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-6">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-5">
            <button
              type="button"
              onClick={() => { setMode('LOGIN'); setError(''); setCreatedInfo(null); }}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                mode === 'LOGIN' ? 'bg-white dark:bg-slate-900 text-blue-700 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('REGISTER'); setError(''); setCreatedInfo(null); }}
              className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                mode === 'REGISTER' ? 'bg-white dark:bg-slate-900 text-blue-700 shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Register Student
            </button>
          </div>

          {createdInfo ? (
            <div className="space-y-4 text-center py-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
              <h2 className="font-extrabold text-lg text-slate-900 dark:text-white">Account Created!</h2>
              <p className="text-xs text-slate-500">Save your unique Student Login ID:</p>
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 font-mono text-lg font-black text-blue-700 dark:text-blue-300">
                {createdInfo.loginId}
              </div>
              <p className="text-[11px] text-slate-500">
                You can sign in anytime using <strong>{createdInfo.loginId}</strong> or <strong>{createdInfo.email}</strong>.
              </p>
              <button
                onClick={() => router.push('/')}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                Go to My Dashboard →
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'REGISTER' ? (
                <>
                  <div>
                    <label className="block text-xs font-bold mb-1">Full Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Rahul Verma"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Email Address</label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rahul@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold mb-1">Target Paper</label>
                      <select
                        value={targetPaper}
                        onChange={(e) => setTargetPaper(e.target.value as 'DA' | 'CS')}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
                      >
                        <option value="DA">GATE DA</option>
                        <option value="CS">GATE CS</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">City</label>
                      <input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Delhi"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-bold mb-1">Email or Login ID</label>
                  <input
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. GP-2027-0001 or aditi@gatepulse.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">Password</label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'LOGIN'
                  ? 'Sign In to My Account'
                  : 'Create Isolated Student Account'}
              </button>
            </form>
          )}

          {!createdInfo && (
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Default Registered Accounts:
              </div>
              <div>Student: <code className="text-blue-600">GP-2027-0001</code> / <code>aditi@gatepulse.in</code> · pw: <code>gate2027</code></div>
              <div>Admin: <code className="text-blue-600">GP-ADMIN-0001</code> / <code>admin@gatepulse.in</code> · pw: <code>gate2027</code></div>
            </div>
          )}
        </div>

        <div className="text-center mt-4">
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-blue-600">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
