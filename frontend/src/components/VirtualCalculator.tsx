'use client';

import React, { useState } from 'react';
import { X, Calculator } from 'lucide-react';

export default function VirtualCalculator({ onClose }: { onClose: () => void }) {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState('0');
  const [deg, setDeg] = useState(true);
  const [mem, setMem] = useState<number>(0);

  const factorial = (n: number): number => {
    if (n < 0 || !Number.isInteger(n) || n > 170) return NaN;
    let r = 1;
    for (let i = 2; i <= n; i += 1) r *= i;
    return r;
  };

  const evaluate = () => {
    if (!expr.trim()) return;
    try {
      const toRad = (v: number) => (deg ? (v * Math.PI) / 180 : v);
      const safe = expr
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/π/g, `(${Math.PI})`)
        .replace(/\be\b/g, `(${Math.E})`)
        .replace(/\^/g, '**')
        .replace(/sin\(/g, `Math.sin(${deg ? 'Math.PI/180*' : ''}(`)
        .replace(/cos\(/g, `Math.cos(${deg ? 'Math.PI/180*' : ''}(`)
        .replace(/tan\(/g, `Math.tan(${deg ? 'Math.PI/180*' : ''}(`)
        .replace(/log\(/g, 'Math.log10(')
        .replace(/ln\(/g, 'Math.log(')
        .replace(/sqrt\(/g, 'Math.sqrt(')
        .replace(/abs\(/g, 'Math.abs(');
      // Close extra paren if deg trig replaced
      const openDiff = (safe.match(/\(/g) || []).length - (safe.match(/\)/g) || []).length;
      const finalExpr = openDiff > 0 ? safe + ')'.repeat(openDiff) : safe;
      // eslint-disable-next-line no-new-func
      const val = Function(`"use strict"; return (${finalExpr});`)();
      void toRad;
      if (typeof val === 'number' && Number.isFinite(val)) {
        const rounded = Number(val.toPrecision(10));
        setResult(String(rounded));
      } else {
        setResult('Error');
      }
    } catch {
      setResult('Error');
    }
  };

  const applyUnary = (fn: (x: number) => number) => {
    const x = parseFloat(result !== '0' && !expr ? result : expr || result);
    if (!Number.isFinite(x)) return;
    const out = fn(x);
    setResult(Number.isFinite(out) ? String(Number(out.toPrecision(10))) : 'Error');
    setExpr('');
  };

  const append = (tok: string) => {
    if (result === 'Error') setResult('0');
    setExpr((prev) => prev + tok);
  };

  const btn =
    'px-2 py-1.5 text-xs font-semibold rounded border border-slate-300 bg-white hover:bg-blue-50 text-slate-800 transition active:scale-95';
  const fnBtn =
    'px-2 py-1.5 text-xs font-medium rounded border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 transition';

  return (
    <div className="fixed top-20 right-8 z-50 w-[340px] rounded-lg shadow-2xl border border-slate-400 bg-[#e8edf5] text-slate-900 overflow-hidden select-none">
      <div className="flex items-center justify-between px-3 py-2 bg-[#1e4f7a] text-white">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Calculator className="w-4 h-4" />
          GATE Virtual Scientific Calculator
        </div>
        <button onClick={onClose} className="hover:bg-white/20 rounded p-0.5" title="Close">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 space-y-2">
        <div className="bg-white border border-slate-300 rounded p-2 text-right font-mono">
          <div className="text-[11px] text-slate-500 min-h-[16px] truncate">{expr || ' '}</div>
          <div className="text-xl font-bold text-slate-900 truncate">{result}</div>
        </div>

        <div className="flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="radio" checked={deg} onChange={() => setDeg(true)} /> Deg
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="radio" checked={!deg} onChange={() => setDeg(false)} /> Rad
            </label>
          </div>
          <div className="text-slate-500 font-mono">M: {mem}</div>
        </div>

        <div className="grid grid-cols-5 gap-1">
          <button className={fnBtn} onClick={() => setMem(0)}>MC</button>
          <button className={fnBtn} onClick={() => setExpr((p) => p + mem)}>MR</button>
          <button className={fnBtn} onClick={() => setMem(parseFloat(result) || 0)}>MS</button>
          <button className={fnBtn} onClick={() => setMem((m) => m + (parseFloat(result) || 0))}>M+</button>
          <button className={fnBtn} onClick={() => setMem((m) => m - (parseFloat(result) || 0))}>M-</button>

          <button className={fnBtn} onClick={() => append('sin(')}>sin</button>
          <button className={fnBtn} onClick={() => append('cos(')}>cos</button>
          <button className={fnBtn} onClick={() => append('tan(')}>tan</button>
          <button className={fnBtn} onClick={() => append('(')}>(</button>
          <button className={fnBtn} onClick={() => append(')')}>)</button>

          <button className={fnBtn} onClick={() => append('ln(')}>ln</button>
          <button className={fnBtn} onClick={() => append('log(')}>log</button>
          <button className={fnBtn} onClick={() => append('^')}>x^y</button>
          <button className={fnBtn} onClick={() => append('sqrt(')}>√x</button>
          <button className={fnBtn} onClick={() => applyUnary(factorial)}>n!</button>

          <button className={fnBtn} onClick={() => applyUnary((x) => 1 / x)}>1/x</button>
          <button className={fnBtn} onClick={() => applyUnary((x) => x * x)}>x²</button>
          <button className={fnBtn} onClick={() => applyUnary(Math.exp)}>e^x</button>
          <button className={fnBtn} onClick={() => append('π')}>π</button>
          <button className={fnBtn} onClick={() => append('e')}>e</button>

          <button className={btn} onClick={() => append('7')}>7</button>
          <button className={btn} onClick={() => append('8')}>8</button>
          <button className={btn} onClick={() => append('9')}>9</button>
          <button className={fnBtn} onClick={() => append('÷')}>÷</button>
          <button
            className="px-2 py-1.5 text-xs font-semibold rounded border border-red-300 bg-red-100 hover:bg-red-200 text-red-700"
            onClick={() => setExpr((p) => p.slice(0, -1))}
          >
            ⌫
          </button>

          <button className={btn} onClick={() => append('4')}>4</button>
          <button className={btn} onClick={() => append('5')}>5</button>
          <button className={btn} onClick={() => append('6')}>6</button>
          <button className={fnBtn} onClick={() => append('×')}>×</button>
          <button
            className="px-2 py-1.5 text-xs font-semibold rounded border border-red-300 bg-red-500 hover:bg-red-600 text-white"
            onClick={() => {
              setExpr('');
              setResult('0');
            }}
          >
            C
          </button>

          <button className={btn} onClick={() => append('1')}>1</button>
          <button className={btn} onClick={() => append('2')}>2</button>
          <button className={btn} onClick={() => append('3')}>3</button>
          <button className={fnBtn} onClick={() => append('-')}>-</button>
          <button
            className="row-span-2 px-2 py-1.5 text-sm font-bold rounded border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={evaluate}
          >
            =
          </button>

          <button className={`${btn} col-span-2`} onClick={() => append('0')}>0</button>
          <button className={btn} onClick={() => append('.')}>.</button>
          <button className={fnBtn} onClick={() => append('+')}>+</button>
        </div>
      </div>
    </div>
  );
}
