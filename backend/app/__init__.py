"""Flask application factory."""
import logging

from flask import Flask, jsonify
from flask_cors import CORS

from .config import load_config
from .middleware.error_handler import register_error_handlers


def create_app(overrides: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.config.update(load_config())
    if overrides:
        app.config.update(overrides)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    if app.config["ENV_NAME"] == "production" and not app.config["SECRET_KEY"]:
        logging.getLogger(__name__).warning("SECRET_KEY is not set.")

    CORS(app, origins=app.config["FRONTEND_URLS"], allow_headers=["Authorization", "Content-Type"],
         methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"], max_age=600)
    register_error_handlers(app)

    from .routes import (auth, evaluations, interviews, profile, questions, recommendations, reports, resumes)
    for module in (auth, profile, resumes, interviews, questions, evaluations, reports, recommendations):
        app.register_blueprint(module.bp, url_prefix="/api")

    @app.get("/api/health")
    def health():
        return jsonify({"data": {
            "status": "ok",
            "supabase_configured": bool(app.config["SUPABASE_URL"] and app.config["SUPABASE_SERVICE_ROLE_KEY"]),
            "ai_configured": bool(app.config["AI_API_KEY"] and app.config["AI_MODEL"]),
        }})

    return app
