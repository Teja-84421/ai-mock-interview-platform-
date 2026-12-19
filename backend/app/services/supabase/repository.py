"""Thin data-access layer over the Supabase PostgREST client.

All queries are parameterised by PostgREST, so no SQL is ever built from user input.
Ownership is enforced by always passing user_id filters (RLS is the second line of defence).
"""
import logging

from ...utils.errors import DatabaseError, NotFound
from .client import get_client

log = logging.getLogger(__name__)


def _run(query):
    try:
        return query.execute()
    except Exception as exc:  # postgrest APIError, network errors
        log.error("Database call failed: %s", type(exc).__name__)
        raise DatabaseError(details={"type": type(exc).__name__}) from exc


def select(table, filters=None, *, columns="*", in_filters=None, search=None, order=None,
           desc=False, limit=None, offset=None, count=False):
    q = get_client().table(table).select(columns, count="exact") if count else get_client().table(table).select(columns)
    for k, v in (filters or {}).items():
        q = q.eq(k, v)
    for k, vals in (in_filters or {}).items():
        q = q.in_(k, list(vals))
    if search:
        col, term = search
        term = term.replace("%", "").replace("_", "")
        q = q.ilike(col, f"%{term}%")
    if order:
        q = q.order(order, desc=desc)
    if limit is not None:
        start = offset or 0
        q = q.range(start, start + limit - 1)
    res = _run(q)
    rows = res.data or []
    return (rows, res.count if res.count is not None else len(rows)) if count else rows


def get_one(table, filters, columns="*"):
    rows = select(table, filters, columns=columns, limit=1)
    return rows[0] if rows else None


def require_one(table, filters, columns="*", what="Resource"):
    row = get_one(table, filters, columns)
    if row is None:
        raise NotFound(f"{what} not found.")
    return row


def insert(table, rows):
    res = _run(get_client().table(table).insert(rows))
    return res.data or []


def update(table, filters, values):
    q = get_client().table(table).update(values)
    for k, v in filters.items():
        q = q.eq(k, v)
    return _run(q).data or []


def delete(table, filters):
    q = get_client().table(table).delete()
    for k, v in filters.items():
        q = q.eq(k, v)
    return _run(q).data or []


def upsert(table, rows, on_conflict):
    return _run(get_client().table(table).upsert(rows, on_conflict=on_conflict)).data or []
