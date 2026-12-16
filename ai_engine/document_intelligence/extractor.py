"""PDF/image text extraction, PII redaction, field parsing, missing-field & expiry detection."""

from datetime import date, datetime
import io
from pathlib import Path
import re
import shutil
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image
from pypdf import PdfReader

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".png", ".jpg", ".jpeg"}

_AADHAAR_RE = re.compile(r"\b(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})\b")
_PAN_RE = re.compile(r"\b([A-Z]{5})(\d{4})([A-Z])\b")
_UDYAM_RE = re.compile(r"\bUDYAM-[A-Z]{2}-\d{2}-\d{7}\b", re.IGNORECASE)
_IFSC_RE = re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b")
_FSSAI_RE = re.compile(r"\b\d{14}\b")
_DATE_RE = re.compile(
    r"(?:valid(?:\s+until|\s+till|\s+upto)?|expir(?:y|es)(?:\s+date)?)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{2}[/-]\d{2}[/-]\d{4})",
    re.IGNORECASE,
)
_AMOUNT_RE = re.compile(r"(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.\d{1,2})?)", re.IGNORECASE)


def mask_sensitive_pii(text: str) -> Tuple[str, bool]:
    """Redact raw 12-digit Aadhaar and full PAN values before persisting or displaying."""
    redacted_any = False

    def _mask_aadhaar(m: re.Match[str]) -> str:
        nonlocal redacted_any
        redacted_any = True
        return f"XXXX-XXXX-{m.group(3)}"

    def _mask_pan(m: re.Match[str]) -> str:
        nonlocal redacted_any
        redacted_any = True
        return f"{m.group(1)[:2]}XXX{m.group(2)[-2:]}{m.group(3)}"

    out = _AADHAAR_RE.sub(_mask_aadhaar, text or "")
    out = _PAN_RE.sub(_mask_pan, out)
    return out, redacted_any


def extract_text_from_bytes(
    file_bytes: bytes,
    filename: str,
    ocr_hint_text: str = "",
) -> Dict[str, Any]:
    """Extract readable text from uploaded PDF/text/image bytes without failing on missing OS OCR binaries."""
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")

    extracted = ""
    engine = "none"
    extra: Dict[str, Any] = {"extension": ext}

    if ext == ".txt":
        extracted = file_bytes.decode("utf-8", errors="ignore")
        engine = "utf8_text_reader"
    elif ext == ".pdf":
        try:
            reader = PdfReader(io.BytesIO(file_bytes))
            pages = [p.extract_text() or "" for p in reader.pages]
            extracted = "\n".join(pages).strip()
            extra["page_count"] = len(reader.pages)
            engine = "pypdf_text_extractor"
        except Exception as exc:
            engine = f"pdf_parse_error ({type(exc).__name__})"
    elif ext in {".png", ".jpg", ".jpeg"}:
        try:
            img = Image.open(io.BytesIO(file_bytes))
            extra["width"] = img.width
            extra["height"] = img.height
            extra["image_format"] = img.format
            try:
                import numpy as np
                from rapidocr_onnxruntime import RapidOCR

                ocr_engine = RapidOCR()
                result, _ = ocr_engine(np.array(img.convert("RGB")))
                if result:
                    extracted = "\n".join(str(line[1]) for line in result if len(line) >= 2).strip()
                engine = "rapidocr_onnxruntime"
            except Exception:
                tess_path = shutil.which("tesseract")
                if tess_path:
                    try:
                        import pytesseract  # type: ignore

                        extracted = pytesseract.image_to_string(img)
                        engine = "pytesseract_ocr"
                    except Exception:
                        engine = "image_pillow_no_pytesseract"
                else:
                    engine = "image_pillow_ocr_unavailable"
        except Exception as exc:
            engine = f"image_parse_error ({type(exc).__name__})"

    if not extracted.strip() and ocr_hint_text.strip():
        extracted = ocr_hint_text.strip()
        engine = f"{engine}+submitted_ocr_text"

    masked_text, pii_redacted = mask_sensitive_pii(extracted)
    return {
        "raw_char_count": len(extracted),
        "masked_text": masked_text,
        "ocr_engine": engine,
        "pii_redacted": pii_redacted,
        "metadata": extra,
    }


def _parse_iso_or_dmy(raw: str) -> Optional[date]:
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(raw.strip(), fmt).date()
        except ValueError:
            continue
    return None


def analyze_document_fields(
    masked_text: str,
    doc_type: str,
    explicit_expiry: Optional[str] = None,
) -> Dict[str, Any]:
    """Extract structured identifiers, detect missing mandatory fields, and flag expiry status."""
    fields: Dict[str, Any] = {}
    udyam = _UDYAM_RE.search(masked_text)
    if udyam:
        fields["udyam_number"] = udyam.group(0).upper()
    ifsc = _IFSC_RE.search(masked_text)
    if ifsc:
        fields["ifsc_code"] = ifsc.group(0).upper()
    fssai = _FSSAI_RE.search(masked_text)
    if fssai:
        fields["license_number_14d"] = fssai.group(0)
    amounts = _AMOUNT_RE.findall(masked_text)
    if amounts:
        fields["detected_amounts_inr"] = amounts[:4]
    if "XXXX-XXXX-" in masked_text:
        fields["aadhaar_status"] = "Masked (privacy preserved)"

    detected_expiry: Optional[date] = None
    expiry_match = _DATE_RE.search(masked_text)
    if expiry_match:
        detected_expiry = _parse_iso_or_dmy(expiry_match.group(1))
    if detected_expiry is None and explicit_expiry:
        detected_expiry = _parse_iso_or_dmy(explicit_expiry)

    expiry_iso: Optional[str] = detected_expiry.isoformat() if detected_expiry else explicit_expiry
    expiry_alert = "none"
    days_remaining: Optional[int] = None
    if detected_expiry is not None:
        days_remaining = (detected_expiry - date.today()).days
        if days_remaining < 0:
            expiry_alert = "expired"
        elif days_remaining <= 30:
            expiry_alert = "expiring_soon"
        else:
            expiry_alert = "valid"

    # Missing-field checklist by document type
    missing_fields: List[str] = []
    low_type = doc_type.lower()
    if "registration" in low_type:
        if "udyam_number" not in fields and "registration" not in masked_text.lower():
            missing_fields.append("Registration / Udyam reference number")
    elif "bank" in low_type:
        if "ifsc_code" not in fields:
            missing_fields.append("Bank IFSC code")
        if not amounts:
            missing_fields.append("Closing / statement INR balance")
    elif "fssai" in low_type or "license" in low_type:
        if "license_number_14d" not in fields:
            missing_fields.append("14-digit FSSAI / Trade license number")
        if detected_expiry is None:
            missing_fields.append("Validity / expiry date")
    elif "income" in low_type:
        if not amounts:
            missing_fields.append("Declared INR income / turnover figure")

    if len(masked_text.strip()) < 15:
        missing_fields.append("Readable extracted text (upload searchable PDF or clearer image)")

    return {
        "extracted_fields": fields,
        "missing_fields": missing_fields,
        "expires_at": expiry_iso,
        "expiry_alert": expiry_alert,
        "days_to_expiry": days_remaining,
    }
