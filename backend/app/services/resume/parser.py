"""Resume file validation and text extraction (PDF via PyMuPDF, DOCX via python-docx)."""
import io
import zipfile

from ...utils.errors import ValidationFailed

ALLOWED_EXTENSIONS = {"pdf", "docx"}
MAX_TEXT_CHARS = 60_000
MAX_PDF_PAGES = 20


def detect_type(filename: str, data: bytes) -> str:
    """Validate extension AND real content signature; return 'pdf' or 'docx'."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ValidationFailed("Only PDF and DOCX resumes are supported.", code="unsupported_file_type")
    if not data:
        raise ValidationFailed("The uploaded file is empty.", code="empty_file")
    if ext == "pdf":
        if not data.lstrip()[:5] == b"%PDF-":
            raise ValidationFailed("The file is not a valid PDF.", code="invalid_file_content")
    else:
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as zf:
                if "word/document.xml" not in zf.namelist():
                    raise ValidationFailed("The file is not a valid DOCX document.", code="invalid_file_content")
        except zipfile.BadZipFile:
            raise ValidationFailed("The file is not a valid DOCX document.", code="invalid_file_content")
    return ext


def _pdf_text(data: bytes) -> str:
    try:
        import pymupdf
    except ImportError:  # older PyMuPDF
        import fitz as pymupdf
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception:
        raise ValidationFailed("The PDF could not be read. It may be corrupted or encrypted.", code="unreadable_file")
    try:
        if doc.needs_pass:
            raise ValidationFailed("Password-protected PDFs are not supported.", code="unreadable_file")
        return "\n".join(page.get_text() for page in list(doc)[:MAX_PDF_PAGES])
    finally:
        doc.close()


def _docx_text(data: bytes) -> str:
    from docx import Document
    try:
        doc = Document(io.BytesIO(data))
    except Exception:
        raise ValidationFailed("The DOCX file could not be read.", code="unreadable_file")
    parts = [p.text for p in doc.paragraphs]
    for table in doc.tables:
        for row in table.rows:
            parts.append(" | ".join(cell.text.strip() for cell in row.cells))
    return "\n".join(parts)


def extract_text(file_type: str, data: bytes) -> str:
    text = _pdf_text(data) if file_type == "pdf" else _docx_text(data)
    text = text.replace("\x00", "").strip()[:MAX_TEXT_CHARS]
    if len(text) < 30:
        raise ValidationFailed(
            "No readable text was found in this resume. Scanned/image-only files are not supported.",
            code="no_text_found")
    return text
