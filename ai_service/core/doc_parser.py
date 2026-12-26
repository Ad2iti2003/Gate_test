"""Extracts structured GATE questions from uploaded PDF, DOCX, DOC, or TXT files.
Splits numbered question blocks (`Q.1`, `Q1.`, `1.`, `1)`), detects MCQ options
`(A)-(D)` or `A)-D)`, determines NAT vs MCQ, and passes each extracted question
through the Python SymPy/AI Auto-Solver when answers are missing."""
from __future__ import annotations

import base64
import io
import re
import zipfile
from typing import List
from xml.etree import ElementTree as ET

from .solver import solve_question


def _extract_text_from_pdf(data: bytes) -> str:
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    pages = []
    for page in reader.pages:
        try:
            pages.append(page.extract_text() or "")
        except Exception:
            continue
    return "\n".join(pages)


def _extract_text_from_docx(data: bytes) -> str:
    try:
        import docx

        d = docx.Document(io.BytesIO(data))
        lines = [p.text for p in d.paragraphs if p.text.strip()]
        for table in d.tables:
            for row in table.rows:
                row_txt = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_txt:
                    lines.append(row_txt)
        return "\n".join(lines)
    except Exception:
        # Pure-stdlib XML fallback for .docx zip containers
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            xml_bytes = z.read("word/document.xml")
        root = ET.fromstring(xml_bytes)
        texts = [el.text for el in root.iter() if el.tag.endswith("}t") and el.text]
        return " ".join(texts)


def _extract_text_from_doc_fallback(data: bytes) -> str:
    # Legacy binary .doc files: extract printable ASCII/UTF-8 text runs safely
    try:
        decoded = data.decode("utf-8", errors="ignore")
    except Exception:
        decoded = data.decode("latin-1", errors="ignore")
    # Keep readable runs of text
    runs = re.findall(r"[A-Za-z0-9\s\.,\?\!\(\)\[\]\{\}\+\-\*/=\:\;\$\^\%\&\|'\"<>]{12,}", decoded)
    return "\n".join(r.strip() for r in runs if r.strip())


def extract_text_from_file(filename: str, content_base64: str) -> str:
    raw_b64 = content_base64.split(",")[-1] if "," in content_base64 else content_base64
    data = base64.b64decode(raw_b64)
    lower = (filename or "").lower()

    if lower.endswith(".pdf"):
        return _extract_text_from_pdf(data)
    if lower.endswith(".docx"):
        return _extract_text_from_docx(data)
    if lower.endswith(".doc"):
        # Check if it's actually a zipped DOCX renamed as .doc
        if data[:2] == b"PK":
            return _extract_text_from_docx(data)
        return _extract_text_from_doc_fallback(data)
    return data.decode("utf-8", errors="ignore")


def parse_questions_from_text(
    text: str,
    paper: str = "DA",
    exam_year: int = 2027,
    subject: str = "Uploaded Document",
    auto_solve: bool = True,
) -> List[dict]:
    clean = re.sub(r"\r\n?", "\n", text or "").strip()
    if not clean:
        return []

    # Split on markers like "Q.1", "Q1.", "Question 1:", or leading "1. " / "1) "
    pattern = r"(?=(?:^|\n)\s*(?:Q(?:uestion)?\.?\s*\d{1,3}[\.\)\:\s]|\d{1,3}[\.\)]\s+[A-Za-z\$]))"
    blocks = [b.strip() for b in re.split(pattern, clean) if b.strip()]

    # If text had no numbering markers, split on blank lines
    if len(blocks) <= 1 and "\n\n" in clean:
        blocks = [b.strip() for b in clean.split("\n\n") if len(b.strip()) >= 10]

    extracted: List[dict] = []
    for idx, raw in enumerate(blocks[:100]):
        # Remove leading question number marker
        body = re.sub(r"^\s*(?:Q(?:uestion)?\.?\s*\d{1,3}[\.\)\:\s]*|\d{1,3}[\.\)]\s+)", "", raw).strip()
        if len(body) < 8:
            continue

        # Detect inline answer marker if present (e.g. "Answer: B" or "Ans: 5")
        ans_match = re.search(r"(?:^|\n)\s*(?:Answer|Ans|Correct\s*Answer)\s*[\:\=\-]\s*(.+)", body, flags=re.I)
        provided_answer = ""
        if ans_match:
            provided_answer = ans_match.group(1).strip()
            body = body[: ans_match.start()].strip()

        # Detect options: (A)... (B)... (C)... (D)... OR A)... B)...
        opt_split = re.split(r"(?:\n|\s+)(?:\([A-D]\)|[A-D]\))\s*", body)
        stem = opt_split[0].strip()
        options: List[str] = []
        if len(opt_split) >= 3:
            options = [o.strip() for o in opt_split[1:5] if o.strip()]

        qtype = "MCQ" if len(options) >= 2 else "NAT"

        # Resolve option letter answer like "A" / "(B)" -> actual option text
        resolved_ans = provided_answer
        if provided_answer and options and re.fullmatch(r"\(?([A-D])\)?", provided_answer, flags=re.I):
            letter = re.sub(r"[^A-D]", "", provided_answer.upper())
            opt_idx = ord(letter) - ord("A")
            if 0 <= opt_idx < len(options):
                resolved_ans = options[opt_idx]

        solution = ""
        solver_meta = None
        if auto_solve and not resolved_ans:
            sres = solve_question(stem, options, qtype, subject)
            if sres.get("solved"):
                resolved_ans = sres["correctAnswer"]
                solution = sres["solution"]
                solver_meta = {
                    "verified": sres.get("confidence") == "HIGH",
                    "engine": sres.get("engine"),
                    "computedAnswer": sres.get("correctAnswer"),
                    "notes": sres.get("notes"),
                }
            else:
                solution = sres.get("solution", "")
                solver_meta = {
                    "verified": False,
                    "engine": sres.get("engine"),
                    "notes": sres.get("notes"),
                }

        # Guess marks (first 5 or last section heuristics default to 2M unless marked)
        marks = 1 if ("1 mark" in raw.lower() or "[1m]" in raw.lower()) else 2

        extracted.append({
            "paper": paper,
            "examYear": int(exam_year),
            "subject": subject,
            "topic": "Imported Document",
            "section": "GA" if "general aptitude" in stem.lower() else "CORE",
            "questionType": qtype,
            "marks": marks,
            "source": "PYQ" if provided_answer else "AI_GENERATED",
            "examMode": "GATE",
            "difficulty": "Medium",
            "question": stem,
            "options": options,
            "correctAnswer": resolved_ans,
            "solution": solution,
            "syllabusVersion": "GATE_2027" if int(exam_year) >= 2027 else "GATE_2026",
            "validationStatus": "APPROVED" if (provided_answer or (solver_meta and solver_meta.get("verified"))) else "PENDING",
            "verification": solver_meta,
            "attribution": "Uploaded PDF/DOC Document",
        })

    return extracted


def parse_document_file(
    filename: str,
    content_base64: str,
    paper: str = "DA",
    exam_year: int = 2027,
    subject: str = "Uploaded Document",
    auto_solve: bool = True,
) -> dict:
    raw_text = extract_text_from_file(filename, content_base64)
    questions = parse_questions_from_text(
        raw_text,
        paper=paper,
        exam_year=exam_year,
        subject=subject,
        auto_solve=auto_solve,
    )
    return {
        "filename": filename,
        "textLength": len(raw_text),
        "extractedCount": len(questions),
        "autoSolvedCount": sum(
            1 for q in questions if q.get("verification") and q["verification"].get("computedAnswer") not in (None, "")
        ),
        "questions": questions,
    }
