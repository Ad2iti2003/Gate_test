"""Smoke test for GATEPulse AI generator & SymPy verifier."""
from core.generator import generate_questions
from core.schemas import Difficulty, GenerateRequest, QuestionType
from core.sympy_verifier import verify_expression

if __name__ == "__main__":
    req = GenerateRequest(
        paper="DA",
        syllabusVersion="GATE_2027",
        subject="Probability and Statistics",
        topic="Bayes Theorem",
        questionType=QuestionType.NAT,
        difficulty=Difficulty.MEDIUM,
        marks=2,
        seed=42,
        count=2,
    )
    qs = generate_questions(req)
    for q in qs:
        print(q.questionId, q.topic, q.correctAnswer, q.verification.verified, q.similarity.maxSimilarity)
    check = verify_expression("(0.3*0.04)/(0.3*0.04 + 0.5*0.02 + 0.2*0.05)", 0.375, 0.01)
    assert check.verified, f"Verification failed: {check}"
    print("SymPy test passed:", check.notes)
