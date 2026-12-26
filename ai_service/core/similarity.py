"""Originality and near-duplicate checker using TF-IDF / token-shingle cosine similarity."""
from __future__ import annotations

import math
import re
from collections import Counter
from typing import List, Optional

from .schemas import SimilarityCheck

STOPWORDS = {
    "the", "a", "an", "of", "in", "to", "is", "are", "for", "and", "or",
    "that", "which", "on", "at", "by", "from", "as", "with", "be", "if",
    "following", "given", "find", "value", "calculate", "what", "one", "two",
}


def _tokenize(text: str) -> List[str]:
    clean = re.sub(r"[^a-zA-Z0-9\s]", " ", (text or "").lower())
    # Replace numbers so changing numbers alone doesn't hide a near-copy!
    tokens = ["<num>" if t.isdigit() else t for t in clean.split()]
    return [t for t in tokens if len(t) > 1 and t not in STOPWORDS]


def _shingles(tokens: List[str], k: int = 2) -> Counter:
    counts = Counter(tokens)
    for i in range(max(0, len(tokens) - k + 1)):
        counts[" ".join(tokens[i : i + k])] += 1
    return counts


def _cosine(a: Counter, b: Counter) -> float:
    if not a or not b:
        return 0.0
    common = set(a.keys()) & set(b.keys())
    num = sum(a[t] * b[t] for t in common)
    den = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    if den == 0:
        return 0.0
    return num / den


def check_similarity(
    candidate_text: str,
    existing_questions: List[dict],
    threshold: float = 0.65,
) -> SimilarityCheck:
    cand_vec = _shingles(_tokenize(candidate_text))
    max_sim = 0.0
    closest_id: Optional[str] = None

    for item in existing_questions or []:
        text = str(item.get("question", ""))
        qid = str(item.get("questionId", "")) or None
        sim = _cosine(cand_vec, _shingles(_tokenize(text)))
        if sim > max_sim:
            max_sim = sim
            closest_id = qid

    max_sim = round(max_sim, 4)
    is_original = max_sim < threshold
    reason = None if is_original else f"High structural similarity ({max_sim:.2%}) with {closest_id} — review before publishing."
    return SimilarityCheck(
        maxSimilarity=max_sim,
        isOriginal=is_original,
        closestQuestionId=closest_id,
        flaggedReason=reason,
    )
