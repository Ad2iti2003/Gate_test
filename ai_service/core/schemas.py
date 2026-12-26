"""Pydantic v2 data contracts for the GATEPulse AI Question Generation service."""
from __future__ import annotations

from enum import Enum
from typing import List, Optional, Union
from pydantic import BaseModel, Field


class QuestionType(str, Enum):
    MCQ = "MCQ"
    MSQ = "MSQ"
    NAT = "NAT"


class Difficulty(str, Enum):
    EASY = "Easy"
    MEDIUM = "Medium"
    HARD = "Hard"


class SourceType(str, Enum):
    PYQ = "PYQ"
    AI_GENERATED = "AI_GENERATED"
    ISRO = "ISRO"
    PSU = "PSU"
    RAILWAY = "RAILWAY"


class ValidationStatus(str, Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class ConceptProfile(BaseModel):
    paper: str
    subject: str
    topic: str
    subtopic: str
    concept: str
    difficulty: Difficulty
    questionType: QuestionType
    marks: int = Field(ge=1, le=2)
    cognitiveSkill: str
    mathOperations: List[str] = Field(default_factory=list)
    syllabusVersion: str = "GATE_2027"


class VerificationResult(BaseModel):
    verified: bool
    engine: str  # "sympy" | "rule_based" | "needs_human_review"
    computedAnswer: Optional[Union[str, float, List[str]]] = None
    tolerance: Optional[float] = None
    notes: str = ""


class SimilarityCheck(BaseModel):
    maxSimilarity: float = Field(ge=0.0, le=1.0)
    isOriginal: bool
    closestQuestionId: Optional[str] = None
    flaggedReason: Optional[str] = None


class GeneratedQuestion(BaseModel):
    questionId: str
    paper: str
    examYear: int = 2027
    subject: str
    topic: str
    subtopic: str
    concept: str
    questionType: QuestionType
    marks: int = Field(ge=1, le=2)
    negativeMarks: float = 0.0
    source: SourceType = SourceType.AI_GENERATED
    examMode: str = "GATE"
    difficulty: Difficulty
    cognitiveSkill: str
    question: str
    options: List[str] = Field(default_factory=list)
    correctAnswer: Union[str, List[str], float]
    natTolerance: Optional[float] = None
    solution: str
    syllabusVersion: str = "GATE_2027"
    validationStatus: ValidationStatus = ValidationStatus.PENDING
    attribution: str = "GATEPulse AI Concept Engine (SymPy Verified)"
    verification: VerificationResult
    similarity: SimilarityCheck
    validationChecklist: List[dict] = Field(default_factory=list)


class GenerateRequest(BaseModel):
    paper: str = "DA"
    syllabusVersion: str = "GATE_2027"
    subject: str = "Probability and Statistics"
    topic: str = "Bayes Theorem"
    questionType: QuestionType = QuestionType.NAT
    difficulty: Difficulty = Difficulty.MEDIUM
    marks: int = Field(default=2, ge=1, le=2)
    cognitiveSkill: str = "Application"
    referencePyqText: Optional[str] = None
    existingQuestions: List[dict] = Field(default_factory=list)
    seed: Optional[int] = None
    count: int = Field(default=1, ge=1, le=10)
    useLlm: bool = False


class VerifyRequest(BaseModel):
    expression: str
    expected: Optional[float] = None
    tolerance: float = 0.01


class ExplainRequest(BaseModel):
    question: str
    correctAnswer: Union[str, List[str], float]
    studentAnswer: Optional[Union[str, List[str], float]] = None
    solution: str = ""
    topic: str = ""
