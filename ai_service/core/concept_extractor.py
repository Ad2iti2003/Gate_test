"""Concept extraction module: analyzes a reference PYQ to capture its conceptual
structure, cognitive skill, mathematical operations, and difficulty level
without simply rewriting numbers."""
from __future__ import annotations

import re
from typing import List
from .schemas import ConceptProfile, Difficulty, QuestionType

MATH_OP_KEYWORDS = {
    "bayes": ["conditional probability", "law of total probability", "division"],
    "posterior": ["conditional probability", "normalization"],
    "eigenvalue": ["characteristic polynomial", "determinant", "root finding"],
    "determinant": ["cofactor expansion", "row reduction"],
    "rank": ["gaussian elimination", "pivot counting"],
    "gradient": ["partial derivatives", "vector evaluation"],
    "integral": ["definite integration", "antiderivative"],
    "limit": ["l'hopital rule", "taylor expansion"],
    "lagrange": ["constrained optimization", "stationary points"],
    "variance": ["expectation", "second moment"],
    "poisson": ["exponential distribution", "factorial"],
    "normal": ["z-score standardization", "cumulative probability"],
    "recurrence": ["master theorem", "asymptotic bound"],
    "dijkstra": ["shortest path relaxation", "priority queue"],
    "bst": ["tree traversal", "invariant check"],
    "heap": ["complete binary tree", "heapify swaps"],
    "sql": ["relational algebra", "join cardinality", "aggregation"],
    "normal form": ["functional dependency", "closure computation", "candidate key"],
    "entropy": ["logarithm base 2", "weighted sum", "information gain"],
    "gini": ["impurity calculation", "binary split"],
    "logistic": ["sigmoid function", "cross-entropy loss"],
    "svm": ["margin maximization", "support vectors"],
    "pca": ["covariance matrix", "eigendecomposition", "variance ratio"],
    "a*": ["admissible heuristic", "path cost f=g+h"],
    "minimax": ["alpha-beta pruning", "game tree evaluation"],
    "cache": ["address mapping", "tag/index/offset bits", "amat calculation"],
    "pipeline": ["cpi speedup", "hazard stalls"],
    "page": ["effective memory access time", "tlb hit ratio", "page fault"],
    "deadlock": ["resource allocation", "banker's safety check"],
    "tcp": ["congestion window", "throughput-delay product"],
    "subnet": ["cidr mask", "host address range"],
    "dfa": ["state minimization", "transition table"],
    "grammar": ["first/follow sets", "ambiguity analysis"],
}


def detect_math_operations(text: str, topic: str) -> List[str]:
    combined = f"{text} {topic}".lower()
    ops: List[str] = []
    for key, op_list in MATH_OP_KEYWORDS.items():
        if key in combined:
            for op in op_list:
                if op not in ops:
                    ops.append(op)
    if not ops:
        ops = ["analytical modeling", "algebraic simplification", "verification"]
    return ops[:4]


def detect_cognitive_skill(text: str, fallback: str = "Application") -> str:
    lower = (text or "").lower()
    if any(w in lower for w in ["prove", "which of the following are true", "necessarily", "always", "implies"]):
        return "Analysis & Evaluation"
    if any(w in lower for w in ["find", "compute", "calculate", "value of", "probability that", "minimum", "maximum"]):
        return "Application"
    if any(w in lower for w in ["define", "known as", "time complexity of", "stands for"]):
        return "Recall & Understanding"
    return fallback


def extract_concept_profile(
    paper: str,
    subject: str,
    topic: str,
    question_type: QuestionType,
    difficulty: Difficulty,
    marks: int,
    cognitive_skill: str,
    reference_text: str | None,
    syllabus_version: str = "GATE_2027",
) -> ConceptProfile:
    subtopic = topic
    concept = topic
    ref = (reference_text or "").strip()

    if ref:
        lower = ref.lower()
        for key in MATH_OP_KEYWORDS:
            if key in lower:
                subtopic = key.replace("_", " ").title()
                concept = f"{topic} — {subtopic} Reasoning"
                break
        # Strip numeric literals to emphasize structural concept
        cleaned = re.sub(r"\d+(\.\d+)?", "<N>", ref)
        if len(cleaned) > 30 and concept == topic:
            concept = f"Structural {topic} problem"
        skill = detect_cognitive_skill(ref, cognitive_skill)
    else:
        skill = cognitive_skill

    ops = detect_math_operations(ref, topic)
    return ConceptProfile(
        paper=paper,
        subject=subject,
        topic=topic,
        subtopic=subtopic,
        concept=concept,
        difficulty=difficulty,
        questionType=question_type,
        marks=marks,
        cognitiveSkill=skill,
        mathOperations=ops,
        syllabusVersion=syllabus_version,
    )
