"""Shared helpers for admin routers."""

from fastapi import HTTPException


def guard_500(fn, *, detail: str, value_error_status: int | None = None):
    """Run fn; turn failures into an HTTP error with a safe, generic detail.

    A ValueError becomes `value_error_status` when given (e.g. 404 for an
    unknown id), otherwise 500 like every other exception.
    """
    try:
        return fn()
    except ValueError as exc:
        if value_error_status is not None:
            raise HTTPException(status_code=value_error_status, detail=str(exc)) from exc
        raise HTTPException(status_code=500, detail=detail) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=detail) from exc
