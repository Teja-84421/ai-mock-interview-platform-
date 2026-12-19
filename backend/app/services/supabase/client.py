"""Supabase client access (service-role, server-side only)."""
from flask import current_app

from ...utils.errors import AppError


def get_client():
    client = current_app.extensions.get("supabase_client")
    if client is not None:
        return client
    url = current_app.config["SUPABASE_URL"]
    key = current_app.config["SUPABASE_SERVICE_ROLE_KEY"]
    if not url or not key:
        raise AppError("Supabase is not configured on the server (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
                       code="supabase_not_configured", status_code=503)
    from supabase import create_client
    client = create_client(url, key)
    current_app.extensions["supabase_client"] = client
    return client
