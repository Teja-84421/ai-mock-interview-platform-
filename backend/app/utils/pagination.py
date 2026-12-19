from .errors import ValidationFailed


def parse_pagination(args, default_size: int = 10, max_size: int = 50) -> tuple[int, int]:
    try:
        page = int(args.get("page", 1))
        size = int(args.get("page_size", default_size))
    except (TypeError, ValueError):
        raise ValidationFailed("page and page_size must be integers.")
    if page < 1 or size < 1 or size > max_size:
        raise ValidationFailed(f"page must be >= 1 and page_size between 1 and {max_size}.")
    return page, size


def page_meta(page: int, size: int, total: int) -> dict:
    return {"page": page, "page_size": size, "total": total, "total_pages": max(1, -(-total // size))}
