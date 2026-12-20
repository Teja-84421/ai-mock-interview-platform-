import jwt
import pytest

from app import create_app
from app.services.ai.answer_evaluator import AIEvaluation, compute_overall
from app.services.ai.provider import build_provider, parse_json_text
from app.utils.errors import AIConfigurationError
from app.utils.topics import normalize_topic


def test_app_starts_and_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json["data"]["status"] == "ok"


def test_config_loads_from_environment(monkeypatch):
    monkeypatch.setenv("AI_MODEL", "demo-model")
    monkeypatch.setenv("MAX_RESUME_MB", "3")
    app = create_app()
    assert app.config["AI_MODEL"] == "demo-model" and app.config["MAX_RESUME_MB"] == 3


def test_protected_endpoint_requires_token(client):
    assert client.get("/api/dashboard").status_code == 401
    r = client.get("/api/dashboard", headers={"Authorization": "Bearer nope"})
    assert r.status_code == 401 and r.json["error"]["code"] == "session_expired"
    assert client.get("/api/dashboard", headers={"Authorization": "Token abc"}).status_code == 401


def test_valid_token_accepted(client, auth_a):
    r = client.get("/api/auth/me", headers=auth_a)
    assert r.status_code == 200 and r.json["data"]["email"] == "a@example.com"


def test_local_jwt_verification(db, ai):
    app = create_app({"TESTING": True, "SUPABASE_JWT_SECRET": "s" * 40})
    app.extensions["supabase_client"], app.extensions["ai_provider"] = db, ai
    c = app.test_client()
    good = jwt.encode({"sub": "u1", "email": "u@x.com", "aud": "authenticated"}, "s" * 40, algorithm="HS256")
    expired = jwt.encode({"sub": "u1", "aud": "authenticated", "exp": 1}, "s" * 40, algorithm="HS256")
    wrong = jwt.encode({"sub": "u1", "aud": "authenticated"}, "x" * 40, algorithm="HS256")
    assert c.get("/api/auth/me", headers={"Authorization": f"Bearer {good}"}).status_code == 200
    assert c.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"}).json["error"]["code"] == "session_expired"
    assert c.get("/api/auth/me", headers={"Authorization": f"Bearer {wrong}"}).status_code == 401


def test_unknown_route_returns_json_404(client):
    r = client.get("/api/nothing")
    assert r.status_code == 404 and "error" in r.json


def test_score_validation_and_weights():
    scores = dict(correctness=100, relevance=50, depth=0, clarity=100, examples=0)
    assert compute_overall(scores) == 65.0  # 40 + 10 + 0 + 15 + 0
    with pytest.raises(Exception):
        AIEvaluation(correctness=101, relevance=0, depth=0, clarity=0, examples=0)
    with pytest.raises(Exception):
        AIEvaluation(correctness=-1, relevance=0, depth=0, clarity=0, examples=0)


def test_json_parsing_handles_fences_and_prose():
    assert parse_json_text('```json\n{"a": 1}\n```') == {"a": 1}
    assert parse_json_text('Here you go: {"a": 2} thanks') == {"a": 2}


def test_missing_ai_key_is_reported_not_faked():
    with pytest.raises(AIConfigurationError):
        build_provider({"AI_API_KEY": "", "AI_MODEL": "m", "AI_PROVIDER": "openai_compatible"})


def test_topic_normalisation():
    assert normalize_topic("dbms") == "DBMS" and normalize_topic("OS") == "Operating Systems"
    assert normalize_topic("") == "General"


def test_question_dedup_regenerates_missing_questions():
    import json
    from app.services.ai.question_generator import generate_questions, is_duplicate

    assert is_duplicate("What is a deadlock in operating systems?", ["what is a deadlock in operating systems"])
    assert not is_duplicate("Explain TCP handshakes", ["what is a deadlock in operating systems"])

    def q(text):
        return {"question": text, "topic": "dbms", "category": "technical", "expected_concepts": ["a"]}

    replies = iter([
        json.dumps({"questions": [q("What is database normalization and why does it matter?"),
                                  q("What is database normalization and why does it matter?"),
                                  q("Explain the ACID properties of transactions with an example.")]}),
        json.dumps({"questions": [q("When would you add an index to a table in PostgreSQL?")]}),
    ])

    class P:
        def complete(self, *a, **k):
            return next(replies)

    out = generate_questions(role="Backend Developer", interview_type="technical", difficulty="beginner",
                             count=3, provider=P())
    assert len(out) == 3 and all(x.topic == "DBMS" for x in out)
    assert len({x.question for x in out}) == 3


def test_unconfigured_supabase_is_reported_not_masked_as_bad_token():
    app = create_app({"TESTING": True, "SUPABASE_JWT_SECRET": "", "SUPABASE_URL": "", "SUPABASE_SERVICE_ROLE_KEY": ""})
    r = app.test_client().get("/api/profile", headers={"Authorization": "Bearer abc"})
    assert r.status_code == 503 and r.json["error"]["code"] == "supabase_not_configured"


def test_cors_allows_only_configured_frontend(client):
    ok = client.options("/api/dashboard", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"
    bad = client.options("/api/dashboard", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"})
    assert "Access-Control-Allow-Origin" not in bad.headers


def test_large_interviews_are_generated_in_parallel_batches_of_five():
    from app.services.ai.question_generator import _batches, generate_questions
    from tests.fakes import FakeProvider
    assert _batches(5) == [5] and _batches(10) == [5, 5] and _batches(20) == [5, 5, 5, 5]
    ai = FakeProvider()
    out = generate_questions(role="Backend Developer", interview_type="mixed", difficulty="beginner", count=20, provider=ai)
    assert len(out) == 20 and len({q.question for q in out}) == 20
    assert len([c for c in ai.calls if "Generate exactly 5" in c]) == 4
    assert any("part 3 of 4" in c for c in ai.calls)
