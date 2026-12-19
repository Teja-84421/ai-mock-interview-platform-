import logging

from flask import jsonify
from pydantic import ValidationError
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge

from ..utils.errors import AppError

log = logging.getLogger(__name__)


def _body(code, message, details=None):
    err = {"code": code, "message": message}
    if details is not None:
        err["details"] = details
    return jsonify({"error": err})


def register_error_handlers(app):
    @app.errorhandler(AppError)
    def handle_app_error(exc: AppError):
        if exc.status_code >= 500:
            log.error("%s: %s", exc.code, exc.message)
        return _body(exc.code, exc.message, exc.details), exc.status_code

    @app.errorhandler(RequestEntityTooLarge)
    def handle_too_large(_exc):
        mb = app.config["MAX_RESUME_MB"]
        return _body("file_too_large", f"The uploaded file is too large. Maximum size is {mb} MB."), 413

    @app.errorhandler(ValidationError)
    def handle_pydantic(exc: ValidationError):
        details = [{"field": ".".join(str(p) for p in e["loc"]), "message": e["msg"]} for e in exc.errors()]
        return _body("validation_error", "The request contains invalid data.", details), 400

    @app.errorhandler(HTTPException)
    def handle_http(exc: HTTPException):
        code = (exc.name or "error").lower().replace(" ", "_")
        return _body(code, exc.description or exc.name), exc.code or 500

    @app.errorhandler(Exception)
    def handle_unexpected(exc: Exception):
        log.error("Unhandled %s", type(exc).__name__, exc_info=True)
        return _body("internal_error", "An unexpected error occurred."), 500
