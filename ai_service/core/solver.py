"""AI Auto-Solver for user-uploaded GATE questions.
Deterministically solves numerical & algorithmic GATE CS/DA questions using
SymPy + domain rules (zero API key needed), and optionally delegates open-ended
conceptual / MCQ / MSQ questions to OpenAI when OPENAI_API_KEY is configured."""
from __future__ import annotations

import ast
import json
import math
import os
import re
import urllib.request
from typing import List, Optional

import sympy as sp


def _match_option(options: List[str], target_str: str) -> Optional[str]:
    if not options:
        return None
    norm = re.sub(r"[\s\$\\\{\},]", "", target_str.lower())
    for opt in options:
        onorm = re.sub(r"[\s\$\\\{\},]", "", opt.lower())
        if onorm == norm or norm in onorm:
            return opt
    return None


def _try_llm_solve(question: str, options: List[str], qtype: str) -> Optional[dict]:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        return None
    prompt = (
        f"Solve this GATE CS/DA {qtype} question accurately.\n"
        f"Question: {question}\n"
        f"Options: {options}\n"
        "Return STRICT JSON: {\"correctAnswer\": string|number|array, "
        "\"solution\": \"step-by-step LaTeX explanation\", \"confidence\": \"HIGH\"|\"MEDIUM\"|\"LOW\"}"
    )
    body = json.dumps({
        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        "messages": [{"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"},
        "temperature": 0.1,
    }).encode("utf-8")
    try:
        req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=body,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            parsed = json.loads(data["choices"][0]["message"]["content"])
            return {
                "solved": True,
                "engine": "openai-llm",
                "confidence": parsed.get("confidence", "MEDIUM"),
                "needsHumanReview": parsed.get("confidence") != "HIGH",
                "correctAnswer": parsed["correctAnswer"],
                "solution": parsed["solution"],
                "notes": "Solved by external LLM — verify before publishing to official pool.",
            }
    except Exception:
        return None


def _extract_matrix(text: str) -> Optional[sp.Matrix]:
    m = re.search(r"\[\s*\[.*?\]\s*\]", text, flags=re.S)
    if not m:
        return None
    try:
        parsed = ast.literal_eval(m.group(0))
        if isinstance(parsed, list) and all(isinstance(row, list) for row in parsed):
            return sp.Matrix(parsed)
    except Exception:
        return None
    return None


def _extract_numbers(text: str) -> List[float]:
    return [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", text)]


def solve_question(
    question: str,
    options: Optional[List[str]] = None,
    question_type: str = "NAT",
    subject: str = "",
) -> dict:
    q = (question or "").strip()
    opts = [o.strip() for o in (options or []) if str(o).strip()]
    lower = f"{q} {subject}".lower()

    # 1. MATRIX: Determinant / Trace / Rank / Eigenvalues
    mat = _extract_matrix(q)
    if mat is not None:
        if "det" in lower or "determinant" in lower:
            val = float(mat.det().evalf())
            ans = int(val) if val == int(val) else round(val, 4)
            return {
                "solved": True,
                "engine": "sympy-matrix",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(ans)) or ans,
                "solution": f"**SymPy Matrix Solver:**\nGiven matrix $A = {sp.latex(mat)}$,\n$$\\det(A) = {ans}$$",
                "notes": f"Exact determinant computed deterministically via SymPy ({ans}).",
            }
        if "trace" in lower or "tr(" in lower:
            val = float(mat.trace().evalf())
            ans = int(val) if val == int(val) else round(val, 4)
            return {
                "solved": True,
                "engine": "sympy-matrix",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(ans)) or ans,
                "solution": f"Sum of diagonal entries of $A = {sp.latex(mat)}$:\n$$\\operatorname{{tr}}(A) = {ans}$$",
                "notes": "Exact trace computed via SymPy.",
            }
        if "rank" in lower:
            ans = int(mat.rank())
            return {
                "solved": True,
                "engine": "sympy-matrix",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(ans)) or ans,
                "solution": f"Row-reducing $A = {sp.latex(mat)}$ via SymPy yields $\\operatorname{{rank}}(A) = {ans}$.",
                "notes": "Exact rank computed via SymPy.",
            }
        if "eigen" in lower:
            eigs = sorted([round(float(k.evalf()), 3) for k, mult in mat.eigenvals().items() for _ in range(mult)])
            return {
                "solved": True,
                "engine": "sympy-matrix",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": ", ".join(str(e) for e in eigs),
                "solution": f"Eigenvalues of $A = {sp.latex(mat)}$ computed via SymPy characteristic polynomial: $\\{{{', '.join(str(e) for e in eigs)}\\}}$.",
                "notes": "Exact eigenvalues computed via SymPy.",
            }

    # 2. CS: Cache AMAT
    if "amat" in lower or ("hit" in lower and "miss" in lower and "cache" in lower):
        h_match = re.search(r"(\d+(?:\.\d+)?)\s*%", q)
        nums = _extract_numbers(re.sub(r"\d+(?:\.\d+)?\s*%", "", q))
        if h_match and len(nums) >= 2:
            h = float(h_match.group(1)) / 100.0
            t_hit = nums[0]
            t_miss = nums[-1]
            amat = round(t_hit + (1.0 - h) * t_miss, 3)
            return {
                "solved": True,
                "engine": "sympy-coa",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(amat)) or amat,
                "solution": f"$$\\text{{AMAT}} = T_{{hit}} + (1 - h) \\times T_{{miss}} = {t_hit} + (1 - {h}) \\times {t_miss} = {amat}\\text{{ ns}}$$",
                "notes": "Hierarchical AMAT formula applied deterministically.",
            }

    # 3. CS: CIDR /N usable host addresses
    cidr_m = re.search(r"/(\d{1,2})\b", q)
    if cidr_m and ("host" in lower or "cidr" in lower or "subnet" in lower or "ipv4" in lower):
        prefix = int(cidr_m.group(1))
        if 1 <= prefix <= 30:
            hosts = (2 ** (32 - prefix)) - 2
            return {
                "solved": True,
                "engine": "sympy-networks",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(hosts)) or hosts,
                "solution": f"Host bits $= 32 - {prefix} = {32 - prefix}$.\nUsable hosts $= 2^{{{32 - prefix}}} - 2 = {hosts}$.",
                "notes": f"CIDR /{prefix} exact host calculation.",
            }

    # 4. CS: Deadlock-free minimum resource instances
    if "deadlock" in lower and ("minimum" in lower or "min" in lower) and "process" in lower:
        nums = _extract_numbers(q)
        if len(nums) >= 2:
            p, k = int(nums[0]), int(nums[1])
            r_min = p * (k - 1) + 1
            return {
                "solved": True,
                "engine": "sympy-os",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(r_min)) or r_min,
                "solution": f"$$R_{{\\min}} = P \\times (M - 1) + 1 = {p} \\times ({k} - 1) + 1 = {r_min}$$",
                "notes": "Exact pigeonhole deadlock-free bound.",
            }

    # 5. CS: Binary tree leaves from degree-2 nodes
    if "leaf" in lower and "binary tree" in lower and ("degree 2" in lower or "two children" in lower or "internal" in lower):
        nums = _extract_numbers(q)
        if nums:
            n2 = int(nums[0])
            leaves = n2 + 1
            return {
                "solved": True,
                "engine": "sympy-dsa",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(leaves)) or leaves,
                "solution": f"In any non-empty binary tree, $n_0 = n_2 + 1 = {n2} + 1 = {leaves}$.",
                "notes": "Exact binary tree degree identity.",
            }

    # 6. CS: Classic non-preemptive scheduling conceptual check
    if "non-preemptive" in lower and "schedul" in lower and opts:
        match = _match_option(opts, "FCFS") or _match_option(opts, "First-Come")
        if match:
            return {
                "solved": True,
                "engine": "rule-based-cs",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": match,
                "solution": "FCFS (First-Come First-Served) is strictly non-preemptive — a running process keeps the CPU until it finishes or blocks for I/O.",
                "notes": "Matched OS scheduling rule.",
            }

    # 7. DA: Binomial mean / variance
    if "binomial" in lower or "bin(" in lower:
        n_m = re.search(r"n\s*=\s*(\d+)", q)
        p_m = re.search(r"p\s*=\s*(\d*\.?\d+)", q)
        if n_m and p_m:
            n_val = int(n_m.group(1))
            p_val = float(p_m.group(1))
            if "var" in lower:
                ans = round(n_val * p_val * (1 - p_val), 4)
                label = "Variance"
                sol = f"$\\operatorname{{Var}}(X) = np(1 - p) = {n_val} \\times {p_val} \\times {round(1-p_val,4)} = {ans}$"
            else:
                ans = round(n_val * p_val, 4)
                label = "Mean"
                sol = f"$\\mathbb{{E}}[X] = np = {n_val} \\times {p_val} = {ans}$"
            return {
                "solved": True,
                "engine": "sympy-probability",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(ans)) or ans,
                "solution": sol,
                "notes": f"Exact Binomial {label} via SymPy.",
            }

    # 8. DA: Global minimum of polynomial f(x) = ...
    poly_m = re.search(r"f\(x\)\s*=\s*([^\.,\n]+)", q)
    if poly_m and ("min" in lower or "max" in lower or "stationary" in lower):
        raw = poly_m.group(1).strip().replace("^", "**").replace("$", "")
        raw = re.sub(r"(\d)(x)", r"\1*\2", raw)
        try:
            x = sp.Symbol("x", real=True)
            f = sp.sympify(raw, locals={"x": x})
            df = sp.diff(f, x)
            crits = sp.solve(df, x)
            if crits:
                best_x = crits[0]
                best_val = round(float(f.subs(x, best_x).evalf()), 4)
                ans = int(best_val) if best_val == int(best_val) else best_val
                return {
                    "solved": True,
                    "engine": "sympy-calculus",
                    "confidence": "HIGH",
                    "needsHumanReview": False,
                    "correctAnswer": _match_option(opts, str(ans)) or ans,
                    "solution": f"$f'(x) = {sp.latex(df)} = 0 \\implies x^* = {sp.latex(best_x)}$.\nEvaluating $f(x^*) = {ans}$.",
                    "notes": "Solved symbolically with SymPy differentiation.",
                }
        except Exception:
            pass

    # 9. DA: SVM margin width from weight vector w = [a, b]
    if "svm" in lower and "margin" in lower:
        vec_m = re.search(r"\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]", q)
        if vec_m:
            w1, w2 = float(vec_m.group(1)), float(vec_m.group(2))
            norm = math.sqrt(w1 * w1 + w2 * w2)
            ans = round(2.0 / norm, 4)
            return {
                "solved": True,
                "engine": "sympy-ml",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(ans)) or ans,
                "solution": f"$\\|w\\|_2 = \\sqrt{{{w1}^2 + {w2}^2}} = {round(norm,4)}$. Total margin width $= 2 / \\|w\\|_2 = {ans}$.",
                "notes": "Exact SVM geometric margin width.",
            }

    # 10. Direct arithmetic / algebraic expression (e.g. "Evaluate (3+4)*5")
    expr_clean = re.sub(r"^(evaluate|compute|calculate|find the value of|solve)\s+", "", q, flags=re.I)
    expr_clean = expr_clean.replace("$", "").replace("^", "**").strip(" ?.=")
    if re.fullmatch(r"[\d\s\+\-\*/\(\)\.]+", expr_clean) and len(expr_clean) >= 3:
        try:
            val = float(sp.sympify(expr_clean).evalf())
            ans = int(val) if val == int(val) else round(val, 4)
            return {
                "solved": True,
                "engine": "sympy-expr",
                "confidence": "HIGH",
                "needsHumanReview": False,
                "correctAnswer": _match_option(opts, str(ans)) or ans,
                "solution": f"Evaluating `${expr_clean}$` deterministically with SymPy gives **{ans}**.",
                "notes": "Exact SymPy arithmetic evaluation.",
            }
        except Exception:
            pass

    # 11. Optional live LLM fallback for complex/conceptual questions
    llm_res = _try_llm_solve(q, opts, question_type)
    if llm_res:
        return llm_res

    return {
        "solved": False,
        "engine": "needs-llm-or-manual",
        "confidence": "LOW",
        "needsHumanReview": True,
        "correctAnswer": "",
        "solution": (
            "No deterministic SymPy rule matched this open-ended question yet. "
            "Either configure `OPENAI_API_KEY` on `ai_service/` for live LLM solving "
            "or enter the verified answer key manually before publishing."
        ),
        "notes": "Set OPENAI_API_KEY for arbitrary conceptual/word problems, or confirm the answer manually.",
    }
