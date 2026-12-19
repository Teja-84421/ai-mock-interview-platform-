import io
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app  # noqa: E402
from app.utils.rate_limit import reset_rate_limits  # noqa: E402
from tests.fakes import FakeProvider, FakeSupabase  # noqa: E402

USER_A, USER_B = "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"


@pytest.fixture
def db():
    d = FakeSupabase()
    d.add_user("token-a", USER_A, "a@example.com")
    d.add_user("token-b", USER_B, "b@example.com")
    return d


@pytest.fixture
def ai():
    return FakeProvider()


@pytest.fixture
def app(db, ai):
    reset_rate_limits()
    app = create_app({"TESTING": True, "SUPABASE_JWT_SECRET": "", "AI_RATE_LIMIT_COUNT": 100,
                      "FRONTEND_URLS": ["http://localhost:5173"]})
    app.extensions["supabase_client"] = db
    app.extensions["ai_provider"] = ai
    return app


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def auth_a():
    return {"Authorization": "Bearer token-a"}


@pytest.fixture
def auth_b():
    return {"Authorization": "Bearer token-b"}


def make_docx(text_lines):
    from docx import Document
    doc = Document()
    for line in text_lines:
        doc.add_paragraph(line)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def make_pdf(text_lines):
    import pymupdf
    doc = pymupdf.open()
    page = doc.new_page()
    y = 72
    for line in text_lines:
        page.insert_text((72, y), line)
        y += 16
    data = doc.tobytes()
    doc.close()
    return data


RESUME_LINES = [
    "Asha Verma", "asha.verma@example.com", "", "Education",
    "B.Tech Computer Science, ABC Institute of Technology, 2027", "", "Technical Skills",
    "Python, Java, SQL, React, Flask, PostgreSQL, Docker, Git", "", "Projects",
    "Library Management System - Flask and PostgreSQL REST API", "Weather Dashboard - React and TypeScript", "",
    "Internships", "Backend Intern at Acme Corp - built REST APIs", "", "Certifications",
    "AWS Cloud Practitioner",
]


@pytest.fixture
def resume_pdf():
    return make_pdf(RESUME_LINES)


@pytest.fixture
def resume_docx():
    return make_docx(RESUME_LINES)
