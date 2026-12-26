"""Helper CLI to parse a downloaded official GATE Master Question Paper PDF
(2017–2026) into structured JSON ready for bulk import via /api/admin/import-csv
or POST /api/questions.

Install optional parser:
    pip install pypdf

Usage:
    python ai_service/pdf_importer.py --pdf path/to/CS1_2026.pdf --year 2026 --paper CS --shift "Shift 1"
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path


def parse_question_blocks(text: str, year: int, paper: str, shift: str) -> list[dict]:
    # Split on official GATE master PDF markers like "Q.1", "Q.12", etc.
    blocks = re.split(r"(?=\bQ\.?\s*\d{1,2}\b)", text)
    questions: list[dict] = []
    for raw in blocks:
        m = re.match(r"Q\.?\s*(\d{1,2})\s*(.+)", raw.strip(), flags=re.S)
        if not m:
            continue
        q_no = int(m.group(1))
        if not (1 <= q_no <= 65):
            continue
        body = m.group(2).strip()
        is_ga = q_no <= 10
        marks = 1 if (1 <= q_no <= 5 or 11 <= q_no <= 35) else 2

        # Detect option markers (A), (B), (C), (D)
        opt_splits = re.split(r"\([A-D]\)", body)
        options = [s.strip() for s in opt_splits[1:5]] if len(opt_splits) >= 5 else []
        q_type = "NAT" if not options else "MCQ"

        questions.append({
            "questionId": f"OFF_{year}_{paper}_{shift.replace(' ', '')}_Q{q_no:02d}",
            "paper": paper,
            "examYear": year,
            "originalYear": year,
            "originalPaperSet": f"{paper} {shift}",
            "originalQuestionNo": q_no,
            "subject": "General Aptitude" if is_ga else f"GATE {paper} Core",
            "topic": "Official Imported Question",
            "section": "GA" if is_ga else "CORE",
            "questionType": q_type,
            "marks": marks,
            "negativeMarks": round(marks / 3, 2) if q_type == "MCQ" else 0,
            "source": "PYQ",
            "examMode": "GATE",
            "difficulty": "Medium",
            "question": opt_splits[0].strip(),
            "options": options,
            "correctAnswer": "",
            "solution": "Add official answer key value before publishing.",
            "syllabusVersion": "GATE_2027" if year >= 2027 else "GATE_2026",
            "validationStatus": "PENDING",
            "attribution": f"Official GATE {year} {paper} {shift} Master Paper PDF",
        })
    return questions


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pdf", required=True, help="Path to downloaded official GATE PDF")
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--paper", choices=["CS", "DA"], required=True)
    parser.add_argument("--shift", default="Shift 1")
    parser.add_argument("--out", default="imported_official_paper.json")
    args = parser.parse_args()

    try:
        from pypdf import PdfReader
    except ImportError:
        raise SystemExit("Install pypdf first: pip install pypdf")

    reader = PdfReader(args.pdf)
    full_text = "\n".join(page.extract_text() or "" for page in reader.pages)
    qs = parse_question_blocks(full_text, args.year, args.paper, args.shift)
    out_path = Path(args.out)
    out_path.write_text(json.dumps(qs, indent=2), encoding="utf-8")
    print(f"Extracted {len(qs)} question blocks into {out_path}. Review & fill official answer keys before importing.")


if __name__ == "__main__":
    main()
