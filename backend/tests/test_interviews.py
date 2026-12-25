import io

import pytest

from tests.conftest import USER_B

CONFIG = {"role": "Python Developer", "interview_type": "technical", "difficulty": "intermediate",
          "question_count": 5, "duration_minutes": 20, "topics": []}


def create(client, headers, **over):
    return client.post("/api/interviews", headers=headers, json={**CONFIG, **over})


def answer_all(client, headers, interview, text="good answer with details"):
    for q in interview["questions"]:
        r = client.put(f"/api/interviews/{interview['id']}/questions/{q['id']}/answer", headers=headers,
                       json={"answer_text": text})
        assert r.status_code == 200, r.json


def test_create_interview_generates_and_stores_questions(client, auth_a, db):
    r = create(client, auth_a)
    assert r.status_code == 201, r.json
    iv = r.json["data"]
    assert iv["status"] == "not_started" and len(iv["questions"]) == 5
    assert [q["position"] for q in iv["questions"]] == [1, 2, 3, 4, 5]
    assert len({q["question_text"] for q in iv["questions"]}) == 5
    assert "expected_concepts" not in iv["questions"][0]
    assert len(db.tables["question_rubrics"]) == 5


@pytest.mark.parametrize("bad", [
    {"question_count": 7}, {"difficulty": "expert"}, {"role": "Wizard"}, {"duration_minutes": 999},
    {"interview_type": "resume"}, {"interview_type": "subject"}, {"role": "Other"}, {"answer_mode": "video"}, {"x": 1},
])
def test_create_validation(client, auth_a, bad):
    r = create(client, auth_a, **bad)
    assert r.status_code == 400 and r.json["error"]["code"] == "validation_error"


def test_resume_based_interview_uses_resume_context(client, auth_a, ai, resume_pdf):
    rid = client.post("/api/resumes", headers=auth_a, data={"file": (io.BytesIO(resume_pdf), "cv.pdf")},
                      content_type="multipart/form-data").json["data"]["id"]
    r = create(client, auth_a, interview_type="resume", resume_id=rid)
    assert r.status_code == 201
    assert "Library Management" in ai.calls[-1] and "<resume>" in ai.calls[-1]


def test_cannot_use_another_users_resume(client, auth_a, auth_b, resume_pdf):
    rid = client.post("/api/resumes", headers=auth_a, data={"file": (io.BytesIO(resume_pdf), "cv.pdf")},
                      content_type="multipart/form-data").json["data"]["id"]
    assert create(client, auth_b, interview_type="resume", resume_id=rid).status_code == 404


def test_ai_not_configured_returns_clear_message(app, client, auth_a):
    app.extensions.pop("ai_provider")
    app.config.update(AI_API_KEY="", AI_MODEL="")
    r = create(client, auth_a)
    assert r.status_code == 503 and r.json["error"]["code"] == "ai_not_configured"
    assert "AI_API_KEY" in r.json["error"]["message"]


def test_malformed_ai_output_is_rejected_and_nothing_stored(client, auth_a, ai, db):
    ai.mode = "garbage"
    r = create(client, auth_a)
    assert r.status_code == 502 and r.json["error"]["code"] == "ai_invalid_response"
    assert not db.tables.get("interviews")
    ai.mode = "down"
    assert create(client, auth_a).status_code == 502


def test_rate_limit_on_ai_endpoints(app, client, auth_a):
    app.config["AI_RATE_LIMIT_COUNT"] = 2
    assert create(client, auth_a).status_code == 201
    assert create(client, auth_a).status_code == 201
    r = create(client, auth_a)
    assert r.status_code == 429 and r.json["error"]["code"] == "rate_limited"


def test_answer_saving_and_status_transitions(client, auth_a):
    iv = create(client, auth_a).json["data"]
    q = iv["questions"][0]
    url = f"/api/interviews/{iv['id']}/questions/{q['id']}/answer"
    assert client.put(url, headers=auth_a, json={"answer_text": "draft"}).status_code == 200
    assert client.put(url, headers=auth_a, json={"answer_text": "final text"}).status_code == 200
    got = client.get(f"/api/interviews/{iv['id']}", headers=auth_a).json["data"]
    assert got["status"] == "in_progress" and got["answers"][q["id"]] == "final text"
    assert client.put(url, headers=auth_a, json={"answer_text": "x" * 6001}).status_code == 400
    assert client.put(url, headers=auth_a, json={}).status_code == 400
    assert client.post(f"/api/interviews/{iv['id']}/abandon", headers=auth_a).json["data"]["status"] == "abandoned"
    assert client.put(url, headers=auth_a, json={"answer_text": "late"}).status_code == 409


def test_cannot_touch_other_users_interview(client, auth_a, auth_b):
    iv = create(client, auth_a).json["data"]
    q = iv["questions"][0]["id"]
    base = f"/api/interviews/{iv['id']}"
    assert client.get(base, headers=auth_b).status_code == 404
    assert client.put(f"{base}/questions/{q}/answer", headers=auth_b, json={"answer_text": "hi"}).status_code == 404
    assert client.post(f"{base}/complete", headers=auth_b).status_code == 404
    assert client.delete(base, headers=auth_b).status_code == 404
    assert client.get(f"{base}/questions", headers=auth_b).status_code == 404
    assert client.get("/api/interviews", headers=auth_b).json["data"] == []


def test_question_from_other_interview_rejected(client, auth_a):
    one = create(client, auth_a).json["data"]
    two = create(client, auth_a).json["data"]
    foreign_q = two["questions"][0]["id"]
    r = client.put(f"/api/interviews/{one['id']}/questions/{foreign_q}/answer", headers=auth_a, json={"answer_text": "x"})
    assert r.status_code == 404


def test_user_id_in_body_is_ignored(client, auth_a, db):
    r = create(client, auth_a, user_id=USER_B)
    assert r.status_code == 400  # unknown field rejected; owner always comes from the token
    iv = create(client, auth_a).json["data"]
    assert db.tables["interviews"][0]["user_id"] != USER_B and iv["user_id"] == db.tables["interviews"][0]["user_id"]


def test_complete_flow_report_and_scores(client, auth_a):
    iv = create(client, auth_a).json["data"]
    qs = iv["questions"]
    for i, q in enumerate(qs):
        text = "good detailed answer" if i < 3 else ("" if i == 3 else "weak reply")
        client.put(f"/api/interviews/{iv['id']}/questions/{q['id']}/answer", headers=auth_a, json={"answer_text": text})
    assert client.get(f"/api/interviews/{iv['id']}/evaluations", headers=auth_a).status_code == 409
    assert client.get(f"/api/reports/{iv['id']}", headers=auth_a).status_code == 409

    r = client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a)
    assert r.status_code == 200, r.json
    rep = r.json["data"]["report"]
    # 3 answers at 90, 1 weak at 40, 1 blank at 0 -> mean of all questions
    assert rep["overall_score"] == pytest.approx((90 * 3 + 40 + 0) / 5)
    assert rep["answered_count"] == 4 and rep["strong_count"] == 3 and rep["weak_count"] == 2
    assert "estimates" in r.json["data"]["disclaimer"]
    assert rep["ai_summary_generated"] is True

    full = client.get(f"/api/reports/{iv['id']}", headers=auth_a).json["data"]
    assert full["interview"]["status"] == "completed" and len(full["questions"]) == 5
    assert full["questions"][0]["expected_concepts"] and full["questions"][3]["evaluation"]["is_blank"] is True
    for e in client.get(f"/api/interviews/{iv['id']}/evaluations", headers=auth_a).json["data"]["evaluations"]:
        assert 0 <= e["overall_score"] <= 100
    assert {s["skill"] for s in full["skills"]} <= {"Python", "DBMS", "Operating Systems", "Data Structures", "Behavioral"}
    # idempotent, and no further edits
    assert client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a).status_code == 200
    q0 = qs[0]["id"]
    assert client.put(f"/api/interviews/{iv['id']}/questions/{q0}/answer", headers=auth_a, json={"answer_text": "x"}).status_code == 409


def test_evaluation_failure_keeps_interview_open_and_retry_finishes(client, auth_a, ai):
    iv = create(client, auth_a).json["data"]
    for i, q in enumerate(iv["questions"]):
        client.put(f"/api/interviews/{iv['id']}/questions/{q['id']}/answer", headers=auth_a,
                   json={"answer_text": f"good answer FAILME" if i == 2 else "good answer"})
    ai.fail_eval_for = {"FAILME"}
    r = client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a)
    assert r.status_code == 502
    assert client.get(f"/api/interviews/{iv['id']}", headers=auth_a).json["data"]["status"] == "in_progress"
    ai.fail_eval_for = set()
    calls_before = len(ai.calls)
    assert client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a).status_code == 200
    eval_calls = [c for c in ai.calls[calls_before:] if "<answer>" in c]
    assert len(eval_calls) == 1  # only the failed answer is re-evaluated


def test_all_blank_interview_scores_zero_without_ai_evaluation(client, auth_a, ai):
    iv = create(client, auth_a).json["data"]
    before = len(ai.calls)
    rep = client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a).json["data"]["report"]
    assert rep["overall_score"] == 0 and rep["answered_count"] == 0
    assert not [c for c in ai.calls[before:] if "<answer>" in c]


def test_history_pagination_filters_and_dashboard(client, auth_a):
    ids = [create(client, auth_a, **({"interview_type": "hr"} if i == 0 else {})).json["data"]["id"] for i in range(3)]
    for iid in ids[:2]:
        iv = client.get(f"/api/interviews/{iid}", headers=auth_a).json["data"]
        answer_all(client, auth_a, iv)
        assert client.post(f"/api/interviews/{iid}/complete", headers=auth_a).status_code == 200
    page = client.get("/api/interviews?page=1&page_size=2", headers=auth_a).json
    assert len(page["data"]) == 2 and page["meta"]["total"] == 3 and page["meta"]["total_pages"] == 2
    assert client.get("/api/interviews?status=completed", headers=auth_a).json["meta"]["total"] == 2
    assert client.get("/api/interviews?interview_type=hr", headers=auth_a).json["meta"]["total"] == 1
    assert client.get("/api/interviews?q=Python", headers=auth_a).json["meta"]["total"] == 3
    assert client.get("/api/interviews?status=bogus", headers=auth_a).status_code == 400
    assert client.get("/api/interviews?page=0", headers=auth_a).status_code == 400
    assert client.get("/api/interviews?page_size=500", headers=auth_a).status_code == 400
    assert any(i["overall_score"] == 90 for i in page["data"] + client.get("/api/interviews?page=2&page_size=2", headers=auth_a).json["data"])

    d = client.get("/api/dashboard", headers=auth_a).json["data"]
    assert d["total_completed"] == 2 and d["average_score"] == 90 and d["highest_score"] == 90
    assert len(d["recent_scores"]) == 2 and d["strongest_skills"] and len(d["recent_interviews"]) == 2
    assert client.get("/api/reports", headers=auth_a).json["meta"]["total"] == 2
    cmp_ = client.get(f"/api/reports/compare?a={ids[0]}&b={ids[1]}", headers=auth_a)
    assert cmp_.status_code == 200 and cmp_.json["data"]["overall_delta"] == 0
    assert client.get(f"/api/reports/compare?a={ids[0]}&b={ids[0]}", headers=auth_a).status_code == 400


def test_dashboard_empty_state(client, auth_b):
    d = client.get("/api/dashboard", headers=auth_b).json["data"]
    assert d["total_completed"] == 0 and d["average_score"] is None and d["recent_interviews"] == []


def test_weak_topic_recommendations_from_real_results(client, auth_a):
    for _ in range(2):
        iv = create(client, auth_a).json["data"]
        answer_all(client, auth_a, iv, text="a weak answer")
        client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a)
    recs = client.get("/api/recommendations", headers=auth_a).json["data"]
    assert recs and recs[0]["status"] == "active" and recs[0]["priority"] == 1
    assert recs[0]["subtopics"][:2] == ["Functional dependencies", "1NF"]
    assert "normalization" in recs[0]["missing_concepts"]
    pr = client.post(f"/api/recommendations/{recs[0]['id']}/practice", headers=auth_a)
    assert pr.status_code == 200 and pr.json["data"]["practice_questions"] == ["Define 2NF?", "What is BCNF?"]
    assert client.patch(f"/api/recommendations/{recs[0]['id']}", headers=auth_a, json={"status": "dismissed"}).json["data"]["status"] == "dismissed"
    assert client.patch(f"/api/recommendations/{recs[0]['id']}", headers=auth_a, json={"status": "weird"}).status_code == 400
    assert client.patch(f"/api/recommendations/{recs[0]['id']}", headers={"Authorization": "Bearer token-b"}, json={"status": "active"}).status_code == 404
    again = client.post("/api/recommendations/refresh", headers=auth_a).json["data"]
    assert next(r for r in again if r["id"] == recs[0]["id"])["status"] == "dismissed"


def test_improvement_is_tracked(client, auth_a):
    iv = create(client, auth_a).json["data"]
    answer_all(client, auth_a, iv, text="weak")
    client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a)
    iv2 = create(client, auth_a).json["data"]
    answer_all(client, auth_a, iv2, text="good answer")
    client.post(f"/api/interviews/{iv2['id']}/complete", headers=auth_a)
    recs = client.get("/api/recommendations", headers=auth_a).json["data"]
    assert recs and all(r["status"] == "improved" for r in recs)


def test_voice_answer_mode_is_stored_and_answers_are_scored_as_text(client, auth_a, db):
    iv = create(client, auth_a, answer_mode="voice").json["data"]
    assert iv["answer_mode"] == "voice" and db.tables["interviews"][0]["answer_mode"] == "voice"
    answer_all(client, auth_a, iv, text="good dictated answer without punctuation")
    r = client.post(f"/api/interviews/{iv['id']}/complete", headers=auth_a)
    assert r.status_code == 200 and r.json["data"]["report"]["overall_score"] == 90
    assert client.get(f"/api/interviews/{iv['id']}", headers=auth_a).json["data"]["answer_mode"] == "voice"
