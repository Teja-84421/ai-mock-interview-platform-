from flask import Blueprint, g

from ..middleware.authentication import require_auth
from ..services.interview_service import complete_interview
from ..services.supabase import repository as repo
from ..utils.constants import DISCLAIMER
from ..utils.errors import Conflict
from ..utils.rate_limit import ai_rate_limit
from ..utils.responses import ok
from .interviews import owned_interview

bp = Blueprint("evaluations", __name__)


@bp.post("/interviews/<interview_id>/complete")
@require_auth
@ai_rate_limit()
def complete(interview_id):
    interview = owned_interview(interview_id)
    if interview["status"] == "abandoned":
        raise Conflict("An abandoned interview cannot be completed.")
    if interview["status"] == "completed":
        report = repo.require_one("interview_reports", {"interview_id": interview_id, "user_id": g.user_id}, what="Report")
        return ok({"interview_id": interview_id, "report": report, "disclaimer": DISCLAIMER})
    report = complete_interview(interview, g.user_id)
    return ok({"interview_id": interview_id, "report": report, "disclaimer": DISCLAIMER})


@bp.get("/interviews/<interview_id>/evaluations")
@require_auth
def list_evaluations(interview_id):
    interview = owned_interview(interview_id)
    if interview["status"] != "completed":
        raise Conflict("Evaluations are available after the interview is completed.", code="interview_not_completed")
    rows = repo.select("answer_evaluations", {"interview_id": interview_id, "user_id": g.user_id})
    return ok({"evaluations": rows, "disclaimer": DISCLAIMER})
