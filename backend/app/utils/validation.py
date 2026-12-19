from flask import request
from pydantic import BaseModel, ValidationError

from .errors import ValidationFailed


def parse_body(model: type[BaseModel]):
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        raise ValidationFailed("Request body must be a JSON object.")
    try:
        return model.model_validate(payload)
    except ValidationError as exc:
        raise ValidationFailed(details=[
            {"field": ".".join(str(p) for p in e["loc"]), "message": e["msg"]} for e in exc.errors()
        ])
