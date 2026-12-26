"""Production FastAPI entrypoint for GATEPulse AI Service.
Run with: uvicorn fastapi_app:app --reload --port 8000"""
from __future__ import annotations

import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.doc_parser import parse_document_file
from core.generator import generate_questions
from core.schemas import ExplainRequest, GenerateRequest, VerifyRequest
from core.similarity import check_similarity
from core.solver import solve_question
from core.sympy_verifier import verify_expression

app = FastAPI(title="GATEPulse AI & SymPy Verification Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "GATEPulse FastAPI AI Service",
        "llmConfigured": bool(os.getenv("OPENAI_API_KEY")),
    }


@app.post("/generate")
def api_generate(req: GenerateRequest):
    qs = [q.model_dump() for q in generate_questions(req)]
    return {"questions": qs, "count": len(qs)}


@app.post("/verify")
def api_verify(req: VerifyRequest):
    return verify_expression(req.expression, req.expected, req.tolerance).model_dump()


@app.post("/solve")
def api_solve(payload: dict):
    return solve_question(
        question=str(payload.get("question", "")),
        options=payload.get("options", []),
        question_type=str(payload.get("questionType", "NAT")),
        subject=str(payload.get("subject", "")),
    )


@app.post("/parse-doc")
def api_parse_doc(payload: dict):
    return parse_document_file(
        filename=str(payload.get("filename", "upload.pdf")),
        content_base64=str(payload.get("contentBase64", "")),
        paper=str(payload.get("paper", "DA")),
        exam_year=int(payload.get("examYear", 2027)),
        subject=str(payload.get("subject", "Uploaded Document")),
        auto_solve=bool(payload.get("autoSolve", True)),
    )


@app.post("/similarity")
def api_similarity(payload: dict):
    return check_similarity(
        str(payload.get("question", "")),
        payload.get("existingQuestions", []),
        float(payload.get("threshold", 0.65)),
    ).model_dump()


@app.post("/explain")
def api_explain(req: ExplainRequest):
    return {
        "explanation": (
            f"Topic: {req.topic}\nYour response: {req.studentAnswer}\n"
            f"Correct response: {req.correctAnswer}\n\n{req.solution}"
        ),
        "engine": "GATEPulse AI Tutor",
    }
