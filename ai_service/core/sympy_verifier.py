"""Deterministic mathematical verifier powered by SymPy.
Verifies numerical expressions, probabilities, matrix eigenvalues/determinants,
limits, integrals, and information-theoretic metrics."""
from __future__ import annotations

import math
from typing import Any, List, Optional
import sympy as sp

from .schemas import VerificationResult


def verify_bayes(priors: List[float], likelihoods: List[float], target_idx: int = 0) -> VerificationResult:
    p_sym = [sp.Rational(str(p)) for p in priors]
    l_sym = [sp.Rational(str(l)) for l in likelihoods]
    total = sum(p * l for p, l in zip(p_sym, l_sym))
    if total == 0:
        return VerificationResult(verified=False, engine="sympy", notes="Total probability is zero.")
    posterior = sp.simplify((p_sym[target_idx] * l_sym[target_idx]) / total)
    val = round(float(posterior.evalf()), 4)
    return VerificationResult(
        verified=True,
        engine="sympy",
        computedAnswer=val,
        tolerance=0.01,
        notes=f"Exact SymPy posterior fraction: {posterior} = {val}",
    )


def verify_matrix_eigen_sum_prod(matrix_rows: List[List[int]]) -> dict[str, Any]:
    m = sp.Matrix(matrix_rows)
    eigs = m.eigenvals()
    det_val = m.det()
    tr_val = m.trace()
    eig_list = []
    for k, mult in eigs.items():
        for _ in range(mult):
            eig_list.append(float(k.evalf()))
    eig_list.sort()
    return {
        "eigenvalues": eig_list,
        "determinant": float(det_val.evalf()),
        "trace": float(tr_val.evalf()),
        "rank": int(m.rank()),
    }


def verify_entropy(probs: List[float]) -> VerificationResult:
    total = sum(probs)
    if abs(total - 1.0) > 1e-6:
        return VerificationResult(verified=False, engine="sympy", notes=f"Probabilities sum to {total}, not 1.")
    expr = sp.Integer(0)
    for p in probs:
        if p > 0:
            pr = sp.Rational(str(p))
            expr -= pr * sp.log(pr, 2)
    val = round(float(expr.evalf()), 4)
    return VerificationResult(
        verified=True,
        engine="sympy",
        computedAnswer=val,
        tolerance=0.01,
        notes=f"Exact Shannon entropy verified with SymPy: {val} bits",
    )


def verify_expression(expression: str, expected: Optional[float] = None, tolerance: float = 0.01) -> VerificationResult:
    try:
        # Allow safe mathematical namespace only
        allowed_syms = {
            "sqrt": sp.sqrt,
            "log": sp.log,
            "ln": sp.log,
            "exp": sp.exp,
            "pi": sp.pi,
            "e": sp.E,
            "sin": sp.sin,
            "cos": sp.cos,
            "tan": sp.tan,
            "Rational": sp.Rational,
            "factorial": sp.factorial,
            "binomial": sp.binomial,
        }
        parsed = sp.sympify(expression, locals=allowed_syms, evaluate=True)
        num_val = float(parsed.evalf())
        if math.isnan(num_val) or math.isinf(num_val):
            return VerificationResult(verified=False, engine="sympy", notes="Expression evaluated to NaN/Inf.")
        num_val = round(num_val, 4)
        if expected is not None:
            ok = abs(num_val - float(expected)) <= tolerance
            return VerificationResult(
                verified=ok,
                engine="sympy",
                computedAnswer=num_val,
                tolerance=tolerance,
                notes=(
                    f"SymPy match: computed {num_val} vs expected {expected} (tol ±{tolerance})"
                    if ok
                    else f"Mismatch: SymPy computed {num_val} vs expected {expected}"
                ),
            )
        return VerificationResult(
            verified=True,
            engine="sympy",
            computedAnswer=num_val,
            tolerance=tolerance,
            notes=f"SymPy evaluated {expression} = {num_val}",
        )
    except Exception as exc:
        return VerificationResult(verified=False, engine="sympy", notes=f"SymPy parse error: {exc}")
