import io

from tests.conftest import USER_A, make_docx, make_pdf
from app.services.resume.extractor import extract_resume_info
from tests.conftest import RESUME_LINES


def upload(client, headers, data, name):
    return client.post("/api/resumes", headers=headers, data={"file": (io.BytesIO(data), name)},
                       content_type="multipart/form-data")


def test_extractor_finds_structured_fields():
    info = extract_resume_info("\n".join(RESUME_LINES))
    assert info["full_name"] == "Asha Verma" and info["email"] == "asha.verma@example.com"
    assert {"Python", "Java", "SQL"} <= set(info["programming_languages"])
    assert {"React", "Flask", "PostgreSQL", "Docker"} <= set(info["skills"])
    assert any("Library Management" in p for p in info["projects"])
    assert any("Acme" in e for e in info["experience"])
    assert any("AWS" in c for c in info["certifications"])
    assert any("B.Tech" in e for e in info["education"])


def test_upload_pdf_and_docx(client, auth_a, db, resume_pdf, resume_docx):
    r = upload(client, auth_a, resume_pdf, "cv.pdf")
    assert r.status_code == 201, r.json
    data = r.json["data"]
    assert data["is_primary"] and "Python" in data["programming_languages"] and "extracted_text" not in data
    assert db.files and next(iter(db.files)).startswith(USER_A + "/")
    r2 = upload(client, auth_a, resume_docx, "cv.docx")
    assert r2.status_code == 201 and not r2.json["data"]["is_primary"]
    assert len(client.get("/api/resumes", headers=auth_a).json["data"]) == 2


def test_upload_rejects_bad_files(client, auth_a, resume_pdf):
    assert upload(client, auth_a, b"hello", "cv.txt").json["error"]["code"] == "unsupported_file_type"
    assert upload(client, auth_a, b"not a pdf", "cv.pdf").json["error"]["code"] == "invalid_file_content"
    assert upload(client, auth_a, resume_pdf, "cv.docx").json["error"]["code"] == "invalid_file_content"
    assert upload(client, auth_a, b"", "cv.pdf").status_code == 400
    assert upload(client, auth_a, make_pdf([]), "blank.pdf").json["error"]["code"] == "no_text_found"
    assert client.post("/api/resumes", headers=auth_a).status_code == 400


def test_upload_too_large(app, client, auth_a):
    app.config["MAX_CONTENT_LENGTH"] = 1024
    r = upload(client, auth_a, b"%PDF-" + b"x" * 5000, "big.pdf")
    assert r.status_code == 413 and r.json["error"]["code"] == "file_too_large"


def test_resume_isolation_between_users(client, auth_a, auth_b, resume_pdf):
    rid = upload(client, auth_a, resume_pdf, "cv.pdf").json["data"]["id"]
    assert client.get(f"/api/resumes/{rid}", headers=auth_b).status_code == 404
    assert client.delete(f"/api/resumes/{rid}", headers=auth_b).status_code == 404
    assert client.get(f"/api/resumes/{rid}/file", headers=auth_b).status_code == 404
    assert client.put(f"/api/resumes/{rid}", headers=auth_b, json={"full_name": "x"}).status_code == 404
    assert client.get("/api/resumes", headers=auth_b).json["data"] == []


def test_edit_replace_download_delete(client, auth_a, db, resume_pdf, resume_docx):
    rid = upload(client, auth_a, resume_pdf, "cv.pdf").json["data"]["id"]
    r = client.put(f"/api/resumes/{rid}", headers=auth_a, json={"skills": ["Rust"], "full_name": "Asha V"})
    assert r.json["data"]["skills"] == ["Rust"] and r.json["data"]["full_name"] == "Asha V"
    assert client.put(f"/api/resumes/{rid}", headers=auth_a, json={"bogus": 1}).status_code == 400
    old_files = set(db.files)
    r = client.post(f"/api/resumes/{rid}/replace", headers=auth_a, data={"file": (io.BytesIO(resume_docx), "new.docx")},
                    content_type="multipart/form-data")
    assert r.status_code == 200 and r.json["data"]["file_type"] == "docx" and not (old_files & set(db.files))
    dl = client.get(f"/api/resumes/{rid}/file", headers=auth_a)
    assert dl.status_code == 200 and "attachment" in dl.headers["Content-Disposition"]
    assert client.delete(f"/api/resumes/{rid}", headers=auth_a).status_code == 200
    assert not db.files and client.get("/api/resumes", headers=auth_a).json["data"] == []


def test_profile_update_and_protected_fields(client, auth_a):
    assert client.get("/api/profile", headers=auth_a).json["data"]["email"] == "a@example.com"
    r = client.put("/api/profile", headers=auth_a, json={"full_name": "Asha", "technical_skills": ["Python", "python", "Go"],
                                                          "preferred_role": "Backend Developer"})
    assert r.status_code == 200 and r.json["data"]["technical_skills"] == ["Python", "Go"]
    assert client.put("/api/profile", headers=auth_a, json={"id": "x"}).status_code == 400
    assert client.put("/api/profile", headers=auth_a, json={"email": "x@y.z"}).status_code == 400
    assert client.put("/api/profile", headers=auth_a, json={}).status_code == 400


def test_resume_ai_analysis_returns_suggestions_only(client, auth_a, resume_pdf):
    rid = upload(client, auth_a, resume_pdf, "cv.pdf").json["data"]["id"]
    r = client.post(f"/api/resumes/{rid}/analyze", headers=auth_a)
    assert r.status_code == 200 and "Docker" in r.json["data"]["suggestions"]["skills"]
