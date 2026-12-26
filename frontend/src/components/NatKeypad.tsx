'use client';

import React from 'react';
import { Delete } from 'lucide-react';

export default function NatKeypad({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const push = (ch: string) => {
    if (ch === '.' && value.includes('.')) return;
    if (ch === '-') {
      onChange(value.startsWith('-') ? value.slice(1) : `-${value}`);
      return;
    }
    onChange(`${value}${ch}`);
  };

  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-'];

  return (
    <div className="w-[240px] mt-4 p-3 rounded-lg border border-slate-300 bg-slate-50 shadow-sm">
      <div className="mb-2">
        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
          Enter Numerical Answer (Virtual Keypad)
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            if (/^-?\d*\.?\d*$/.test(v)) onChange(v);
          }}
          placeholder="e.g. 0.375"
          className="w-full px-3 py-2 text-base font-mono font-bold bg-white border border-slate-400 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900"
        />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => push(k)}
            className="py-2 text-sm font-bold rounded bg-white border border-slate-300 hover:bg-blue-50 text-slate-800 shadow-sm active:scale-95 transition"
          >
            {k === '-' ? '±' : k}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(value.slice(0, -1))}
          className="col-span-2 py-2 text-xs font-semibold rounded bg-amber-100 border border-amber-300 hover:bg-amber-200 text-amber-900 flex items-center justify-center gap-1"
        >
          <Delete className="w-3.5 h-3.5" /> Backspace
        </button>
        <button
          type="button"
          onClick={() => onChange('')}
          className="py-2 text-xs font-semibold rounded bg-red-100 border border-red-300 hover:bg-red-200 text-red-700"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
