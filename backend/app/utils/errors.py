"""Application error types mapped to consistent JSON responses."""


class AppError(Exception):
    status_code = 500
    code = "internal_error"
    message = "Something went wrong."

    def __init__(self, message: str | None = None, *, code: str | None = None,
                 status_code: int | None = None, details=None):
        super().__init__(message or self.message)
        self.message = message or self.message
        if code:
            self.code = code
        if status_code:
            self.status_code = status_code
        self.details = details


class ValidationFailed(AppError):
    status_code = 400
    code = "validation_error"
    message = "The request contains invalid data."


class AuthError(AppError):
    status_code = 401
    code = "unauthorized"
    message = "Authentication is required."


class Forbidden(AppError):
    status_code = 403
    code = "forbidden"
    message = "You do not have access to this resource."


class NotFound(AppError):
    status_code = 404
    code = "not_found"
    message = "Resource not found."


class Conflict(AppError):
    status_code = 409
    code = "conflict"
    message = "The request conflicts with the current state."


class RateLimited(AppError):
    status_code = 429
    code = "rate_limited"
    message = "Too many requests. Please try again later."


class AIConfigurationError(AppError):
    status_code = 503
    code = "ai_not_configured"
    message = "The AI provider is not configured on the server."


class AIProviderError(AppError):
    status_code = 502
    code = "ai_provider_error"
    message = "The AI provider request failed. Please try again."


class AIResponseError(AppError):
    status_code = 502
    code = "ai_invalid_response"
    message = "The AI returned a response that could not be used. Please try again."


class DatabaseError(AppError):
    status_code = 500
    code = "database_error"
    message = "A database error occurred."
