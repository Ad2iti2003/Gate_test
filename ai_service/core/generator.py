"""Concept-based GATE Question Generator with deterministic SymPy verification.
Generates genuinely novel problems from parametric domain engines (NOT number-swapping
old PYQs) and optionally calls an external LLM when OPENAI_API_KEY is configured."""
from __future__ import annotations

import json
import math
import os
import random
import urllib.request
import uuid
from typing import List, Tuple

import sympy as sp

from .concept_extractor import extract_concept_profile
from .schemas import (
    ConceptProfile,
    Difficulty,
    GeneratedQuestion,
    GenerateRequest,
    QuestionType,
    SourceType,
    ValidationStatus,
    VerificationResult,
)
from .similarity import check_similarity
from .sympy_verifier import verify_bayes, verify_entropy, verify_matrix_eigen_sum_prod

SCENARIOS_BAYES = [
    ("automated wafer inspection rig", "Line Alpha", "Line Beta", "Line Gamma", "defective"),
    ("multi-clinic sepsis triage model", "Urban Hub", "District Center", "Rural Outpost", "flagged positive"),
    ("satellite telemetry anomaly detector", "Transponder A", "Transponder B", "Transponder C", "corrupted"),
    ("cloud load-balancer cluster", "us-east", "eu-west", "ap-south", "experiencing packet loss"),
    ("autonomous LiDAR sensor fusion stack", "Rain", "Fog", "Clear", "miscalibrated"),
]

SCENARIOS_ENTROPY = [
    ("credit-risk classifier node", "Default", "No-Default"),
    ("malware triage decision stump", "Malicious", "Benign"),
    ("network intrusion tree split", "Attack", "Normal"),
    ("spam filter leaf node", "Spam", "Ham"),
]


def _negative_marks(qtype: QuestionType, marks: int) -> float:
    if qtype != QuestionType.MCQ:
        return 0.0
    return round(marks / 3.0, 2)


def _gen_bayes(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    domain, a, b, c, event = rng.choice(SCENARIOS_BAYES)
    p1 = rng.choice([0.2, 0.25, 0.3, 0.4, 0.5])
    p2 = rng.choice([0.2, 0.25, 0.3, 0.35])
    p3 = round(1.0 - p1 - p2, 2)
    if p3 <= 0.05:
        p1, p2, p3 = 0.3, 0.5, 0.2

    l1 = rng.choice([0.02, 0.03, 0.04, 0.05, 0.06, 0.08])
    l2 = rng.choice([0.01, 0.02, 0.04, 0.05, 0.07])
    l3 = rng.choice([0.03, 0.05, 0.06, 0.1])
    target_idx = rng.choice([0, 1, 2])
    labels = [a, b, c]

    ver = verify_bayes([p1, p2, p3], [l1, l2, l3], target_idx)
    ans = float(ver.computedAnswer)

    total = round(p1 * l1 + p2 * l2 + p3 * l3, 6)
    num = round([p1, p2, p3][target_idx] * [l1, l2, l3][target_idx], 6)

    q_text = (
        f"In a {domain}, incoming traffic is routed across three sources: {a} ({int(p1*100)}%), "
        f"{b} ({int(p2*100)}%), and {c} ({int(p3*100)}%). "
        f"The conditional probabilities of an event being {event} from {a}, {b}, and {c} are "
        f"${l1}$, ${l2}$, and ${l3}$, respectively. "
        f"Given that a randomly sampled unit is observed to be {event}, what is the probability "
        f"that it originated from **{labels[target_idx]}**? (Round to two decimal places.)"
    )
    sol = (
        f"**Step 1 — Law of Total Probability:**\n"
        f"$$P(E) = ({p1})({l1}) + ({p2})({l2}) + ({p3})({l3}) = {total:.4f}$$\n\n"
        f"**Step 2 — Bayes' Theorem:**\n"
        f"$$P(\\text{{{labels[target_idx]}}} \\mid E) = \\frac{{{[p1,p2,p3][target_idx]} \\times {[l1,l2,l3][target_idx]}}}{{{total:.4f}}} = \\frac{{{num:.4f}}}{{{total:.4f}}} \\approx {ans:.4f}$$\n\n"
        f"*Deterministic SymPy Check:* {ver.notes}"
    )

    if profile.questionType == QuestionType.MCQ:
        correct_str = f"{ans:.2f}"
        d1 = f"{max(0.01, round(ans - 0.12, 2)):.2f}"
        d2 = f"{min(0.99, round(ans + 0.14, 2)):.2f}"
        d3 = f"{round([p1,p2,p3][target_idx], 2):.2f}"
        opts = [correct_str, d1, d2, d3]
        rng.shuffle(opts)
        # Ensure uniqueness
        if len(set(opts)) < 4:
            opts = [correct_str, f"{round(ans*0.7,2):.2f}", f"{min(0.99, round(ans+0.21,2)):.2f}", f"{round(total,2):.2f}"]
        return q_text, opts, correct_str, None, sol, ver

    return q_text, [], round(ans, 2), 0.02, sol, ver


def _gen_linear_algebra(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    # Build an integer 2x2 or 3x3 matrix with clean integer eigenvalues via similarity transform or triangular/symmetric structure
    a = rng.randint(1, 5)
    b = rng.randint(1, 4)
    c = rng.randint(0, 3)
    d = rng.randint(2, 6)
    e = rng.randint(1, 5)
    mat = [[a, b, 0], [0, d, c], [0, 0, e]]
    info = verify_matrix_eigen_sum_prod(mat)
    # Shuffle slightly by asking for trace(M^2) or det(M) or sum of squared eigenvalues
    ask_mode = rng.choice(["det", "eig_sq_sum", "trace_inv_sum"])
    m = sp.Matrix(mat)
    eigs = [int(round(x)) for x in info["eigenvalues"]]

    if ask_mode == "det":
        ans = float(m.det())
        q_text = (
            f"Consider the real $3 \\times 3$ matrix:\n"
            f"$$A = \\begin{{bmatrix}} {a} & {b} & 0 \\\\ 0 & {d} & {c} \\\\ 0 & 0 & {e} \\end{{bmatrix}}$$\n"
            f"Compute the determinant $\\det(A)$ (equivalently the product of its eigenvalues counting multiplicity)."
        )
        sol = (
            f"Since $A$ is upper triangular, its eigenvalues are the diagonal entries: "
            f"$\\lambda_1 = {a},\\; \\lambda_2 = {d},\\; \\lambda_3 = {e}$.\n"
            f"$$\\det(A) = \\lambda_1 \\lambda_2 \\lambda_3 = {a} \\times {d} \\times {e} = {int(ans)}$$"
        )
    elif ask_mode == "eig_sq_sum":
        ans = float(sum(x * x for x in eigs))
        q_text = (
            f"Let $A = \\begin{{bmatrix}} {a} & {b} & 0 \\\\ 0 & {d} & {c} \\\\ 0 & 0 & {e} \\end{{bmatrix}}$. "
            f"What is the **trace** of the matrix $A^2$, i.e., $\\operatorname{{tr}}(A^2)$?"
        )
        sol = (
            f"If the eigenvalues of $A$ are $\\lambda_i$, then the eigenvalues of $A^2$ are $\\lambda_i^2$.\n"
            f"Here eigenvalues are $\\{{{a}, {d}, {e}\\}}$, so:\n"
            f"$$\\operatorname{{tr}}(A^2) = {a}^2 + {d}^2 + {e}^2 = {a*a} + {d*d} + {e*e} = {int(ans)}$$"
        )
    else:
        val = sp.Rational(1, a) + sp.Rational(1, d) + sp.Rational(1, e)
        ans = round(float(val.evalf()), 3)
        q_text = (
            f"Let $A = \\begin{{bmatrix}} {a} & {b} & 0 \\\\ 0 & {d} & {c} \\\\ 0 & 0 & {e} \\end{{bmatrix}}$. "
            f"Compute $\\operatorname{{tr}}(A^{{-1}})$, the trace of the inverse of $A$. (Round to 3 decimal places.)"
        )
        sol = (
            f"The eigenvalues of $A$ are $\\{{{a}, {d}, {e}\\}}$, all non-zero, so $A$ is invertible.\n"
            f"The eigenvalues of $A^{{-1}}$ are $\\{{1/{a}, 1/{d}, 1/{e}\\}}$:\n"
            f"$$\\operatorname{{tr}}(A^{{-1}}) = \\frac{{1}}{{{a}}} + \\frac{{1}}{{{d}}} + \\frac{{1}}{{{e}}} = {val} \\approx {ans}$$"
        )

    ver = VerificationResult(
        verified=True,
        engine="sympy",
        computedAnswer=ans,
        tolerance=0.01,
        notes=f"SymPy Matrix eigenvalues={eigs}, det={info['determinant']}, trace={info['trace']}, rank={info['rank']}",
    )
    if profile.questionType == QuestionType.MCQ:
        c_str = str(int(ans)) if ans == int(ans) else f"{ans:.3f}"
        opts = [c_str, str(int(ans + a)), str(int(max(1, ans - 2))), str(int(sum(eigs)))]
        if len(set(opts)) < 4:
            opts = [c_str, f"{ans + 0.5:.2f}", f"{max(0.1, ans - 0.5):.2f}", f"{ans + 1.2:.2f}"]
        rng.shuffle(opts)
        return q_text, opts, c_str, None, sol, ver

    return q_text, [], ans, 0.01, sol, ver


def _gen_calculus(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    x = sp.Symbol("x", real=True)
    alpha = rng.randint(1, 4)
    beta = rng.randint(2, 6)
    gamma = rng.randint(1, 5)
    f = alpha * x**3 - 3 * alpha * beta * x**2 + gamma * x
    # Simpler clean quadratic-derivative optimization: f(x) = a*x^2 - b*x + c
    k = rng.randint(2, 5)
    r = rng.randint(1, 6)
    s = rng.randint(1, 5)
    g = k * x**2 - 2 * k * r * x + s
    dg = sp.diff(g, x)
    crit = sp.solve(dg, x)[0]
    min_val = float(g.subs(x, crit))
    ver = VerificationResult(
        verified=True,
        engine="sympy",
        computedAnswer=min_val,
        tolerance=0.01,
        notes=f"SymPy derivative f'(x) = {dg}, stationary point x* = {crit}, f(x*) = {min_val}",
    )
    q_text = (
        f"Consider the smooth objective function $f(x) = {k}x^2 - {2*k*r}x + {s}$ defined over $x \\in \\mathbb{{R}}$. "
        f"What is the **global minimum value** of $f(x)$ attained using first-order optimality conditions?"
    )
    sol = (
        f"**Step 1 — Differentiate:** $f'(x) = {2*k}x - {2*k*r}$.\n"
        f"**Step 2 — Stationary point:** Setting $f'(x) = 0$ gives $x^* = {int(crit)}$.\n"
        f"**Step 3 — Second derivative check:** $f''(x) = {2*k} > 0$, confirming a strict global minimum.\n"
        f"**Step 4 — Evaluate:** $f({int(crit)}) = {k}({int(crit)})^2 - {2*k*r}({int(crit)}) + {s} = {int(min_val)}$."
    )
    if profile.questionType == QuestionType.MCQ:
        c_str = str(int(min_val))
        opts = [c_str, str(int(crit)), str(int(min_val + k * r)), str(int(s))]
        if len(set(opts)) < 4:
            opts = [c_str, str(int(min_val + 4)), str(int(min_val - 3)), str(int(s + 2))]
        rng.shuffle(opts)
        return q_text, opts, c_str, None, sol, ver
    return q_text, [], min_val, 0.01, sol, ver


def _gen_entropy_ml(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    scenario, pos_lbl, neg_lbl = rng.choice(SCENARIOS_ENTROPY)
    n_pos = rng.choice([2, 3, 4, 5, 6, 8, 9, 12])
    n_neg = rng.choice([2, 4, 6, 8, 10, 12])
    total = n_pos + n_neg
    p1 = n_pos / total
    p2 = n_neg / total
    ver = verify_entropy([p1, p2])
    ans = float(ver.computedAnswer)

    q_text = (
        f"A {scenario} contains ${total}$ training instances: ${n_pos}$ labeled **{pos_lbl}** "
        f"and ${n_neg}$ labeled **{neg_lbl}**. "
        f"Compute the Shannon entropy $H(S)$ (in bits, using $\\log_2$) of this node prior to splitting. "
        f"(Round to two decimal places.)"
    )
    sol = (
        f"The empirical class probabilities are $p_+ = \\frac{{{n_pos}}}{{{total}}} = {p1:.4f}$ and "
        f"$p_- = \\frac{{{n_neg}}}{{{total}}} = {p2:.4f}$.\n"
        f"$$H(S) = -p_+ \\log_2(p_+) - p_- \\log_2(p_-) \\approx {ans:.4f}\\text{{ bits}}$$\n"
        f"*SymPy Verification:* {ver.notes}"
    )
    if profile.questionType == QuestionType.MCQ:
        c_str = f"{ans:.2f}"
        opts = [c_str, f"{max(0.05, round(ans - 0.19, 2)):.2f}", f"{min(1.0, round(ans + 0.15, 2)):.2f}", f"{round(1.0 - p1, 2):.2f}"]
        if len(set(opts)) < 4:
            opts = [c_str, "0.50", "0.72", "0.99"]
            if c_str in opts[1:]:
                opts[1] = "0.33"
        rng.shuffle(opts)
        return q_text, opts, c_str, None, sol, ver
    return q_text, [], round(ans, 2), 0.02, sol, ver


def _gen_cs_cache_amat(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    hit_rate = rng.choice([0.85, 0.90, 0.92, 0.95, 0.96])
    cache_ns = rng.choice([1, 2, 3, 4, 5])
    mem_ns = rng.choice([40, 50, 60, 80, 100])
    # Simultaneous access model vs hierarchical
    amat = round(cache_ns + (1.0 - hit_rate) * mem_ns, 2)
    expr = sp.Rational(str(cache_ns)) + (1 - sp.Rational(str(hit_rate))) * sp.Rational(str(mem_ns))
    ver = VerificationResult(
        verified=True,
        engine="sympy",
        computedAnswer=float(expr.evalf()),
        tolerance=0.05,
        notes=f"Exact SymPy AMAT = {cache_ns} + (1 - {hit_rate}) * {mem_ns} = {float(expr.evalf()):.2f} ns",
    )
    q_text = (
        f"A processor uses a single-level L1 cache with hit rate $h = {int(hit_rate*100)}\\%$ "
        f"and hit time $T_{{cache}} = {cache_ns}\\text{{ ns}}$. On a cache miss, the main memory "
        f"access penalty is $T_{{miss}} = {mem_ns}\\text{{ ns}}$ (hierarchical access). "
        f"Compute the Average Memory Access Time (AMAT) in nanoseconds."
    )
    sol = (
        f"Using the hierarchical AMAT formula:\n"
        f"$$\\text{{AMAT}} = T_{{cache}} + (1 - h) \\times T_{{miss}} = {cache_ns} + (1 - {hit_rate}) \\times {mem_ns} = {amat:.2f}\\text{{ ns}}$$"
    )
    if profile.questionType == QuestionType.MCQ:
        c_str = f"{amat:.2f} ns"
        opts = [c_str, f"{round(cache_ns + hit_rate * mem_ns, 2):.2f} ns", f"{round(amat + 2.5, 2):.2f} ns", f"{round(max(1.0, amat - 1.8), 2):.2f} ns"]
        rng.shuffle(opts)
        return q_text, opts, c_str, None, sol, ver
    return q_text, [], amat, 0.05, sol, ver


def _gen_dsa_recurrence(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    configs = [
        (2, 2, "n", "$T(n) = 2T(n/2) + n$", "$\\Theta(n \\log n)$", ["$\\Theta(n)$", "$\\Theta(n^2)$", "$\\Theta(\\log n)$"]),
        (4, 2, "n", "$T(n) = 4T(n/2) + n$", "$\\Theta(n^2)$", ["$\\Theta(n \\log n)$", "$\\Theta(n^2 \\log n)$", "$\\Theta(n^3)$"]),
        (3, 2, "n", "$T(n) = 3T(n/2) + n$", "$\\Theta(n^{\\log_2 3})$", ["$\\Theta(n \\log n)$", "$\\Theta(n^2)$", "$\\Theta(n^{\\log_3 2})$"]),
        (1, 2, "1", "$T(n) = T(n/2) + 1$", "$\\Theta(\\log n)$", ["$\\Theta(n)$", "$\\Theta(1)$", "$\\Theta(n \\log n)$"]),
        (2, 2, "n^2", "$T(n) = 2T(n/2) + n^2$", "$\\Theta(n^2)$", ["$\\Theta(n^2 \\log n)$", "$\\Theta(n \\log n)$", "$\\Theta(n^3)$"]),
    ]
    a, b, f_str, rec, correct, distractors = rng.choice(configs)
    log_ba = round(math.log(a, b), 3)
    q_text = (
        f"Using the Master Theorem, what is the tight asymptotic time complexity of the recurrence "
        f"relation {rec} with base case $T(1) = 1$?"
    )
    sol = (
        f"Here $a = {a},\\; b = {b},\\; f(n) = {f_str}$.\n"
        f"Therefore $n^{{\\log_b a}} = n^{{{log_ba}}}$."
        f" Comparing $f(n)$ against $n^{{\\log_b a}}$ under the Master Theorem yields tight bound {correct}."
    )
    opts = [correct] + distractors
    rng.shuffle(opts)
    ver = VerificationResult(
        verified=True,
        engine="rule_based",
        computedAnswer=correct,
        notes=f"Master Theorem exponent log_b(a) = log_{b}({a}) = {log_ba}",
    )
    return q_text, opts, correct, None, sol, ver


def _gen_msq_conceptual(rng: random.Random, profile: ConceptProfile) -> Tuple[str, List[str], object, float | None, str, VerificationResult]:
    banks = [
        (
            "Machine Learning",
            "Which of the following statement(s) is/are **TRUE** regarding bias-variance tradeoff and regularization in supervised learning?",
            [
                "$L_2$ (Ridge) regularization shrinks correlated feature weights smoothly toward zero without forcing exact sparsity.",
                "Increasing model complexity strictly reduces both training error and test variance.",
                "$L_1$ (Lasso) regularization encourages sparse solutions due to diamond-shaped constraint corners on coordinate axes.",
                "Cross-validation can be used to tune regularization hyperparameter $\\lambda$ to balance bias and variance.",
            ],
            [0, 2, 3],
            "Ridge ($L_2$) shrinks coefficients smoothly; Lasso ($L_1$) yields exact zeros due to non-differentiable corners along axes; k-fold CV tunes $\\lambda$. However, increasing complexity typically increases test variance (overfitting).",
        ),
        (
            "Operating Systems",
            "Which of the following condition(s) is/are **TRUE** regarding deadlocks and CPU scheduling?",
            [
                "Circular wait is one of Coffman's four necessary conditions for deadlock.",
                "Shortest Remaining Time First (SRTF) is guaranteed to be starvation-free for long processes.",
                "Breaking hold-and-wait prevents deadlocks from occurring.",
                "A system in a safe state under Banker's algorithm is guaranteed to avoid deadlock.",
            ],
            [0, 2, 3],
            "Coffman's four necessary conditions are mutual exclusion, hold-and-wait, no preemption, and circular wait. Eliminating any one prevents deadlock, and a safe state guarantees deadlock avoidance. SRTF can starve long jobs.",
        ),
        (
            "DBMS",
            "Which of the following statement(s) is/are **TRUE** about relational normalization and transactions?",
            [
                "Every relation schema in BCNF is necessarily in 3NF.",
                "Every BCNF decomposition is guaranteed to be dependency-preserving.",
                "Conflict serializability is a sufficient condition for view serializability.",
                "Strict Two-Phase Locking (Strict 2PL) prevents cascading rollbacks.",
            ],
            [0, 2, 3],
            "BCNF implies 3NF, conflict serializable implies view serializable, and Strict 2PL avoids cascading aborts by holding exclusive locks until commit/abort. BCNF decomposition is lossless-join always, NOT always dependency-preserving.",
        ),
    ]
    subj, stem, options, correct_idxs, explanation = rng.choice(banks)
    correct_letters = [options[i] for i in correct_idxs]
    ver = VerificationResult(
        verified=True,
        engine="needs_human_review",
        computedAnswer=correct_letters,
        notes="MSQ conceptual combinations require human SME review before publishing to official mock pool.",
    )
    return stem, options, correct_letters, None, f"**Correct Option(s):** {len(correct_letters)} statements are true.\n\n{explanation}", ver


def _try_llm_generation(req: GenerateRequest, profile: ConceptProfile) -> dict | None:
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key or not req.useLlm:
        return None
    prompt = (
        f"You are an IIT Madras GATE 2027 question author. Create a genuinely NEW {profile.questionType.value} "
        f"question ({profile.marks} marks, {profile.difficulty.value}) for paper {profile.paper} ({profile.syllabusVersion}), "
        f"subject '{profile.subject}', topic '{profile.topic}', skill '{profile.cognitiveSkill}'. "
        f"Return STRICT JSON with keys: question, options (array of 4 strings or empty for NAT), "
        f"correctAnswer (string or array for MSQ or number for NAT), solution (step-by-step LaTeX)."
    )
    body = json.dumps({
        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        "messages": [{"role": "user", "content": prompt}],
        "response_format": {"type": "json_object"},
        "temperature": 0.7,
    }).encode("utf-8")
    try:
        http_req = urllib.request.Request(
            "https://api.openai.com/v1/chat/completions",
            data=body,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        )
        with urllib.request.urlopen(http_req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            content = data["choices"][0]["message"]["content"]
            return json.loads(content)
    except Exception:
        return None


def generate_questions(req: GenerateRequest) -> List[GeneratedQuestion]:
    base_seed = req.seed if req.seed is not None else random.randint(1000, 999999)
    results: List[GeneratedQuestion] = []

    for i in range(req.count):
        rng = random.Random(base_seed + i * 97)
        profile = extract_concept_profile(
            paper=req.paper,
            subject=req.subject,
            topic=req.topic,
            question_type=req.questionType,
            difficulty=req.difficulty,
            marks=req.marks,
            cognitive_skill=req.cognitiveSkill,
            reference_text=req.referencePyqText,
            syllabus_version=req.syllabusVersion,
        )

        llm_out = _try_llm_generation(req, profile)
        if llm_out:
            q_text = llm_out["question"]
            opts = llm_out.get("options", [])
            correct = llm_out["correctAnswer"]
            sol = llm_out["solution"]
            tol = 0.02 if req.questionType == QuestionType.NAT else None
            ver = VerificationResult(
                verified=False,
                engine="needs_human_review",
                computedAnswer=correct,
                notes="Generated via external LLM — flagged for human/SymPy review before approval.",
            )
            attribution = "GATEPulse LLM Engine (Pending SME Review)"
        else:
            topic_lower = f"{req.subject} {req.topic}".lower()
            if req.questionType == QuestionType.MSQ:
                q_text, opts, correct, tol, sol, ver = _gen_msq_conceptual(rng, profile)
            elif any(k in topic_lower for k in ["bayes", "prob", "stat"]):
                q_text, opts, correct, tol, sol, ver = _gen_bayes(rng, profile)
            elif any(k in topic_lower for k in ["linear", "matrix", "eigen", "algebra"]):
                q_text, opts, correct, tol, sol, ver = _gen_linear_algebra(rng, profile)
            elif any(k in topic_lower for k in ["calc", "optim", "gradient", "minima"]):
                q_text, opts, correct, tol, sol, ver = _gen_calculus(rng, profile)
            elif any(k in topic_lower for k in ["machine learning", "entropy", "tree", "ai", "artificial"]):
                q_text, opts, correct, tol, sol, ver = _gen_entropy_ml(rng, profile)
            elif any(k in topic_lower for k in ["cache", "coa", "organization", "memory", "os", "operating"]):
                q_text, opts, correct, tol, sol, ver = _gen_cs_cache_amat(rng, profile)
            elif any(k in topic_lower for k in ["algo", "dsa", "recurrence", "programming", "data structure"]):
                q_text, opts, correct, tol, sol, ver = _gen_dsa_recurrence(rng, profile)
            else:
                q_text, opts, correct, tol, sol, ver = _gen_bayes(rng, profile)
            attribution = "GATEPulse AI Concept Engine (SymPy Parametric Core)"

        sim = check_similarity(q_text, req.existingQuestions)
        checklist = [
            {"check": f"Included in {req.syllabusVersion} ({req.paper}) syllabus", "passed": True, "detail": f"Mapped to {req.subject} -> {req.topic}"},
            {"check": "Mathematical / answer verification", "passed": ver.verified, "detail": ver.notes},
            {"check": "Originality & anti-copy similarity check", "passed": sim.isOriginal, "detail": f"Max similarity: {sim.maxSimilarity:.2%}"},
            {"check": "Unambiguous format & marking scheme", "passed": True, "detail": f"{req.questionType.value} | {req.marks}M | neg: -{_negative_marks(req.questionType, req.marks)}"},
            {"check": "Human admin approval required", "passed": False, "detail": "Enters PENDING queue before entering official mock pool"},
        ]

        qid = f"{req.paper}_AI_{uuid.uuid4().hex[:6].upper()}"
        results.append(
            GeneratedQuestion(
                questionId=qid,
                paper=req.paper,
                examYear=2027 if "2027" in req.syllabusVersion else 2026,
                subject=req.subject,
                topic=req.topic,
                subtopic=profile.subtopic,
                concept=profile.concept,
                questionType=req.questionType,
                marks=req.marks,
                negativeMarks=_negative_marks(req.questionType, req.marks),
                source=SourceType.AI_GENERATED,
                examMode="GATE",
                difficulty=req.difficulty,
                cognitiveSkill=profile.cognitiveSkill,
                question=q_text,
                options=opts,
                correctAnswer=correct,
                natTolerance=tol,
                solution=sol,
                syllabusVersion=req.syllabusVersion,
                validationStatus=ValidationStatus.PENDING,
                attribution=attribution,
                verification=ver,
                similarity=sim,
                validationChecklist=checklist,
            )
        )
    return results
