import logging
import uuid

from flask import Blueprint, Response, current_app, g, request

from ..middleware.authentication import require_auth
from ..schemas.requests import ResumeUpdate
from ..services.ai import resume_ai
from ..services.resume.extractor import extract_resume_info
from ..services.resume.parser import detect_type, extract_text
from ..services.supabase import repository as repo
from ..services.supabase.client import get_client
from ..utils.errors import Conflict, ValidationFailed
from ..utils.rate_limit import ai_rate_limit
from ..utils.responses import ok
from ..utils.validation import parse_body

bp = Blueprint("resumes", __name__)
log = logging.getLogger(__name__)
LIST_FIELDS = ("education", "projects", "experience", "certifications")
VIEW_COLUMNS = ("id,file_name,file_type,file_size,full_name,email,education,projects,experience,"
                "certifications,is_primary,created_at,updated_at")


def resume_view(row: dict, skills: list[dict] | None = None) -> dict:
    if skills is None:
        skills = repo.select("resume_skills", {"resume_id": row["id"]}, order="skill")
    view = {k: row.get(k) for k in VIEW_COLUMNS.split(",")}
    view["skills"] = [s["skill"] for s in skills if s["category"] == "skill"]
    view["programming_languages"] = [s["skill"] for s in skills if s["category"] == "language"]
    return view


def _owned(resume_id: str) -> dict:
    return repo.require_one("resumes", {"id": resume_id, "user_id": g.user_id}, what="Resume")


def _write_skills(resume_id: str, skills: list[str], languages: list[str]):
    repo.delete("resume_skills", {"resume_id": resume_id, "user_id": g.user_id})
    rows = [{"resume_id": resume_id, "user_id": g.user_id, "skill": s, "category": "skill"} for s in dict.fromkeys(skills)]
    rows += [{"resume_id": resume_id, "user_id": g.user_id, "skill": s, "category": "language"} for s in dict.fromkeys(languages)]
    if rows:
        repo.insert("resume_skills", rows)


def _read_upload():
    file = request.files.get("file")
    if file is None or not file.filename:
        raise ValidationFailed("Attach a resume file in the 'file' field.")
    data = file.read()
    if len(data) > current_app.config["MAX_RESUME_MB"] * 1024 * 1024:
        raise ValidationFailed(f"The file exceeds the {current_app.config['MAX_RESUME_MB']} MB limit.", code="file_too_large")
    name = file.filename.replace("\\", "/").split("/")[-1][:200]
    file_type = detect_type(name, data)
    return name, data, file_type, extract_text(file_type, data)


def _store_file(path: str, data: bytes, file_type: str):
    mime = "application/pdf" if file_type == "pdf" else \
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    get_client().storage.from_(current_app.config["RESUME_BUCKET"]).upload(path, data, {"content-type": mime})


def _remove_file(path: str):
    try:
        get_client().storage.from_(current_app.config["RESUME_BUCKET"]).remove([path])
    except Exception as exc:
        log.warning("Could not remove stored file: %s", type(exc).__name__)


@bp.get("/resumes")
@require_auth
def list_resumes():
    rows = repo.select("resumes", {"user_id": g.user_id}, columns=VIEW_COLUMNS, order="created_at", desc=True)
    skills = repo.select("resume_skills", {"user_id": g.user_id}, order="skill")
    return ok([resume_view(r, [s for s in skills if s["resume_id"] == r["id"]]) for r in rows])


@bp.post("/resumes")
@require_auth
def upload_resume():
    if len(repo.select("resumes", {"user_id": g.user_id}, columns="id")) >= current_app.config["MAX_RESUMES_PER_USER"]:
        raise Conflict(f"You can store up to {current_app.config['MAX_RESUMES_PER_USER']} resumes. Delete one first.",
                       code="resume_limit_reached")
    name, data, file_type, text = _read_upload()
    info = extract_resume_info(text)
    path = f"{g.user_id}/{uuid.uuid4()}.{file_type}"
    _store_file(path, data, file_type)
    try:
        has_primary = repo.get_one("resumes", {"user_id": g.user_id, "is_primary": True}, columns="id") is not None
        row = repo.insert("resumes", {
            "user_id": g.user_id, "file_name": name, "storage_path": path, "file_type": file_type,
            "file_size": len(data), "extracted_text": text, "full_name": info["full_name"], "email": info["email"],
            **{k: info[k] for k in LIST_FIELDS}, "is_primary": not has_primary})[0]
        _write_skills(row["id"], info["skills"], info["programming_languages"])
    except Exception:
        _remove_file(path)
        raise
    return ok(resume_view(row), 201)


@bp.get("/resumes/<resume_id>")
@require_auth
def get_resume(resume_id):
    return ok(resume_view(_owned(resume_id)))


@bp.put("/resumes/<resume_id>")
@require_auth
def update_resume(resume_id):
    row = _owned(resume_id)
    body = parse_body(ResumeUpdate).model_dump(exclude_unset=True)
    skills, langs = body.pop("skills", None), body.pop("programming_languages", None)
    make_primary = body.pop("is_primary", None)
    if make_primary is False and row["is_primary"]:
        raise ValidationFailed("Choose another resume as primary instead of unsetting this one.")
    if make_primary and not row["is_primary"]:
        repo.update("resumes", {"user_id": g.user_id, "is_primary": True}, {"is_primary": False})
        body["is_primary"] = True
    if body:
        row = repo.update("resumes", {"id": resume_id, "user_id": g.user_id}, body)[0]
    if skills is not None or langs is not None:
        current = repo.select("resume_skills", {"resume_id": resume_id})
        _write_skills(
            resume_id,
            skills if skills is not None else [s["skill"] for s in current if s["category"] == "skill"],
            langs if langs is not None else [s["skill"] for s in current if s["category"] == "language"])
    return ok(resume_view(row))


@bp.delete("/resumes/<resume_id>")
@require_auth
def delete_resume(resume_id):
    row = _owned(resume_id)
    repo.delete("resumes", {"id": resume_id, "user_id": g.user_id})
    _remove_file(row["storage_path"])
    if row["is_primary"]:
        rest = repo.select("resumes", {"user_id": g.user_id}, columns="id", order="created_at", desc=True, limit=1)
        if rest:
            repo.update("resumes", {"id": rest[0]["id"], "user_id": g.user_id}, {"is_primary": True})
    return ok({"deleted": True})


@bp.post("/resumes/<resume_id>/replace")
@require_auth
def replace_resume(resume_id):
    row = _owned(resume_id)
    name, data, file_type, text = _read_upload()
    info = extract_resume_info(text)
    path = f"{g.user_id}/{uuid.uuid4()}.{file_type}"
    _store_file(path, data, file_type)
    try:
        updated = repo.update("resumes", {"id": resume_id, "user_id": g.user_id}, {
            "file_name": name, "storage_path": path, "file_type": file_type, "file_size": len(data),
            "extracted_text": text, "full_name": info["full_name"], "email": info["email"],
            **{k: info[k] for k in LIST_FIELDS}})[0]
        _write_skills(resume_id, info["skills"], info["programming_languages"])
    except Exception:
        _remove_file(path)
        raise
    _remove_file(row["storage_path"])
    return ok(resume_view(updated))


@bp.get("/resumes/<resume_id>/file")
@require_auth
def download_resume(resume_id):
    """Streams the private file through the API; the storage bucket is never public."""
    row = _owned(resume_id)
    data = get_client().storage.from_(current_app.config["RESUME_BUCKET"]).download(row["storage_path"])
    mime = "application/pdf" if row["file_type"] == "pdf" else \
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    safe = row["file_name"].replace('"', "")
    return Response(data, mimetype=mime, headers={"Content-Disposition": f'attachment; filename="{safe}"',
                                                   "Cache-Control": "private, no-store"})


@bp.post("/resumes/<resume_id>/analyze")
@require_auth
@ai_rate_limit()
def analyze_resume(resume_id):
    """Optional AI review. Returns suggestions only; nothing is saved until the student applies them."""
    row = _owned(resume_id)
    return ok({"suggestions": resume_ai.suggest(row["extracted_text"] or "")})
