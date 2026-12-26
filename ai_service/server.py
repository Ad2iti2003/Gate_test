"""Zero-dependency HTTP server for the GATEPulse Python AI Service.
Runs immediately with Python 3.11 + Pydantic + SymPy (no pip install required)."""
from __future__ import annotations

import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

from core.doc_parser import parse_document_file
from core.generator import generate_questions
from core.schemas import ExplainRequest, GenerateRequest, VerifyRequest
from core.similarity import check_similarity
from core.solver import solve_question
from core.sympy_verifier import verify_expression

PORT = int(os.getenv("AI_SERVICE_PORT", "8000"))


class AIServiceHandler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, payload: dict) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self) -> None:
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {
                "status": "ok",
                "service": "GATEPulse AI & SymPy Verifier",
                "engine": "python-sympy-pydantic",
                "llmConfigured": bool(os.getenv("OPENAI_API_KEY")),
            })
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        try:
            if self.path == "/generate":
                req = GenerateRequest(**data)
                generated = [q.model_dump() for q in generate_questions(req)]
                self._send_json(200, {"questions": generated, "count": len(generated)})
                return

            if self.path == "/verify":
                req = VerifyRequest(**data)
                res = verify_expression(req.expression, req.expected, req.tolerance)
                self._send_json(200, res.model_dump())
                return

            if self.path == "/solve":
                res = solve_question(
                    question=str(data.get("question", "")),
                    options=data.get("options", []),
                    question_type=str(data.get("questionType", "NAT")),
                    subject=str(data.get("subject", "")),
                )
                self._send_json(200, res)
                return

            if self.path == "/parse-doc":
                res = parse_document_file(
                    filename=str(data.get("filename", "upload.pdf")),
                    content_base64=str(data.get("contentBase64", "")),
                    paper=str(data.get("paper", "DA")),
                    exam_year=int(data.get("examYear", 2027)),
                    subject=str(data.get("subject", "Uploaded Document")),
                    auto_solve=bool(data.get("autoSolve", True)),
                )
                self._send_json(200, res)
                return

            if self.path == "/similarity":
                res = check_similarity(
                    candidate_text=str(data.get("question", "")),
                    existing_questions=data.get("existingQuestions", []),
                    threshold=float(data.get("threshold", 0.65)),
                )
                self._send_json(200, res.model_dump())
                return

            if self.path == "/explain":
                req = ExplainRequest(**data)
                hint = (
                    f"Let's break down this **{req.topic or 'GATE'}** problem step-by-step:\n\n"
                    f"- **Your answer:** `{req.studentAnswer if req.studentAnswer is not None else 'Not Attempted'}`\n"
                    f"- **Correct answer:** `{req.correctAnswer}`\n\n"
                    f"**Guided Derivation:**\n{req.solution}\n\n"
                    f"**Key Takeaway:** Double-check boundary conditions, signs, and whether the question is MCQ, MSQ, or NAT before locking your final answer."
                )
                self._send_json(200, {"explanation": hint, "engine": "GATEPulse AI Tutor"})
                return

            self._send_json(404, {"error": f"Unknown endpoint {self.path}"})
        except Exception as exc:
            self._send_json(422, {"error": str(exc)})

    def log_message(self, fmt: str, *args) -> None:
        print(f"[AI-Service] {fmt % args}")


if __name__ == "__main__":
    print(f"Starting GATEPulse Python AI & SymPy Service on http://localhost:{PORT}")
    HTTPServer(("0.0.0.0", PORT), AIServiceHandler).serve_forever()
